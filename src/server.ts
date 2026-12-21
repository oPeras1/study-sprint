import { AIChatAgent, type OnChatMessageOptions } from "@cloudflare/ai-chat";
import { routeAgentRequest, type Connection } from "agents";
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage
} from "ai";
import { z } from "zod";
import {
  formatPlan,
  maxMessageLength,
  planSchema,
  roomPattern,
  type StudyState
} from "./plan";

const systemPrompt = [
  "You are Study Sprint, a practical study coach. Help the user plan one focused study session.",
  "If the topic or time budget is missing, ask for it. Make 1 to 8 concrete steps with integer minutes that add up to the user's time budget, up to 240 minutes. Use a short title and end with a quick way to check understanding. Use the saved plan data if asked to revise it.",
  'Return a JSON object with "reply" (a short introduction or clarifying question), "title", "totalMinutes", and "steps" (an array of objects with "minutes" and "task"). If asking a question, use an empty title, zero minutes, and no steps. The app renders the plan, so leave the steps out of the reply. The app handles saving separately. Never claim that a plan was saved.'
].join("\n");

const replySchema = planSchema.extend({
  reply: z.string().max(800),
  title: z.string().max(100),
  totalMinutes: z.number().int().min(0).max(240),
  steps: z.array(planSchema.shape.steps.element).max(8)
});
const replyJsonSchema = z.toJSONSchema(replySchema, {
  target: "draft-7",
  io: "input"
});

function messageText(message: UIMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export class ChatAgent extends AIChatAgent<Env, StudyState> {
  initialState: StudyState = { draftPlan: null, savedPlan: null };
  maxPersistedMessages = 40;
  chatRecovery = true;

  validateStateChange(_next: StudyState, source: Connection | "server") {
    if (source !== "server") {
      throw new Error("Use the chat to save a study plan.");
    }
  }

  private savePlan() {
    const plan = this.state.draftPlan;
    if (!plan)
      return "There’s no draft to save yet. Tell me what you want to study and how much time you have.";
    this.setState({ ...this.state, savedPlan: plan });
    return "Saved " + plan.title + " (" + plan.totalMinutes + " min).";
  }

  private getPlan() {
    const plan = this.state.savedPlan;
    return plan
      ? "Here’s your saved plan:\n\n" + formatPlan(plan)
      : "You don’t have a saved plan yet.";
  }

  private async draftReply(signal?: AbortSignal) {
    const saved = this.state.savedPlan ?? null;
    const recent = this.messages.slice(-12).flatMap((message) => {
      const content = messageText(message);
      return content &&
        (message.role === "user" || message.role === "assistant")
        ? [{ role: message.role, content }]
        : [];
    });
    try {
      const answer = await this.env.AI.run(
        "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
        {
          messages: [
            {
              role: "system",
              content:
                systemPrompt + "\nSaved plan data: " + JSON.stringify(saved)
            },
            ...recent
          ],
          response_format: {
            type: "json_schema",
            json_schema: replyJsonSchema
          },
          max_tokens: 700,
          temperature: 0.3
        }
      );
      const response =
        typeof answer === "object" && answer !== null && "response" in answer
          ? answer.response
          : answer;
      const { reply, ...draft } = replySchema.parse(
        typeof response === "string" ? JSON.parse(response) : response
      );
      if (draft.steps.length) {
        const plan = planSchema.parse(draft);
        const total = plan.steps.reduce((sum, step) => sum + step.minutes, 0);
        if (total !== plan.totalMinutes)
          return "The draft didn’t add up to the time budget. Try asking for the same plan again.";
        if (!signal?.aborted) this.setState({ ...this.state, draftPlan: plan });
        return [reply, formatPlan(plan)].filter(Boolean).join("\n\n");
      }
      return (
        reply || "What would you like to study, and how much time do you have?"
      );
    } catch (error) {
      console.warn(
        "Study plan generation failed",
        error instanceof z.ZodError
          ? error.issues.map((issue) => [issue.path.join("."), issue.code])
          : error instanceof Error
            ? error.name
            : "unknown"
      );
      return "I couldn’t generate a plan this time. Try again with a topic and a number of minutes.";
    }
  }

  async onChatMessage(_onFinish: unknown, options?: OnChatMessageOptions) {
    const lastMessage = this.messages.at(-1);
    const lastText = lastMessage ? messageText(lastMessage).trim() : "";
    if (!lastText || lastText.length > maxMessageLength) {
      return new Response("Enter a study message of up to 2,000 characters.", {
        status: 400
      });
    }

    const command = lastText
      .toLowerCase()
      .replaceAll("’", "'")
      .replace(/[.!?]+$/, "");
    const save =
      /^(?:please )?save(?: (?:it|this|that|my|the|latest|complete|current|study|plan|draft|one|please))*$/.test(
        command
      );
    const recall =
      /^(?:please )?(?:show(?: me)?|what is|what's|get|recall|retrieve)(?: (?:my|the|last))* saved(?: study)? plan(?: please)?$/.test(
        command
      );

    return createUIMessageStreamResponse({
      stream: createUIMessageStream({
        execute: async ({ writer }) => {
          const text = save
            ? this.savePlan()
            : recall
              ? this.getPlan()
              : await this.draftReply(options?.abortSignal);
          if (options?.abortSignal?.aborted) return;
          const id = crypto.randomUUID();
          writer.write({ type: "text-start", id });
          writer.write({ type: "text-delta", id, delta: text });
          writer.write({ type: "text-end", id });
        }
      })
    });
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const [, scope, agent, room] = url.pathname.split("/");
    if (
      scope !== "agents" ||
      agent !== "chat-agent" ||
      !roomPattern.test(room ?? "")
    ) {
      return new Response("Not found", { status: 404 });
    }

    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) {
      return new Response("Cross-origin agent requests are unavailable.", {
        status: 403
      });
    }

    return (
      (await routeAgentRequest(request, env)) ??
      new Response("Not found", { status: 404 })
    );
  }
} satisfies ExportedHandler<Env>;
