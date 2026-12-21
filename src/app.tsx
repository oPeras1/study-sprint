import { useAgentChat } from "@cloudflare/ai-chat/react";
import { useAgent } from "agents/react";
import { useEffect, useRef, useState } from "react";
import { maxMessageLength, roomPattern, type StudyState } from "./plan";
import type { ChatAgent } from "./server";

const examples = [
  "I have 30 minutes to study SQL joins.",
  "Help me practice Spanish for 20 minutes.",
  "Plan 45 minutes on IPv6 subnetting."
];

function studyRoom() {
  const key = "study-sprint-room";
  const freshRoom = crypto.randomUUID();
  try {
    const stored = localStorage.getItem(key);
    if (stored && roomPattern.test(stored)) return stored;
    localStorage.setItem(key, freshRoom);
  } catch {
    // Chat still works when browser storage is unavailable.
  }
  return freshRoom;
}

export default function App() {
  const [room] = useState(studyRoom);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const [study, setStudy] = useState<StudyState>({
    draftPlan: null,
    savedPlan: null
  });
  const thread = useRef<HTMLDivElement>(null);
  const agent = useAgent<ChatAgent, StudyState>({
    agent: "ChatAgent",
    name: room,
    onOpen: () => setConnected(true),
    onClose: () => setConnected(false),
    onStateUpdate: setStudy
  });

  const { messages, sendMessage, status, stop, error } = useAgentChat({
    agent,
    experimental_throttle: 80
  });
  const working = status === "submitted" || status === "streaming";
  const canSend = connected && !working;
  const { savedPlan } = study;

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [messages, working]);

  function submit(text: string) {
    const message = text.trim();
    if (!canSend || !message) return;
    setInput("");
    void sendMessage({ text: message });
  }

  return (
    <main className="shell">
      <header className="masthead">
        <div>
          <h1>Study Sprint</h1>
          <p>Turn a study goal into a timed plan.</p>
        </div>
        <output className="connection" data-connected={connected}>
          {connected ? "Connected" : "Connecting…"}
        </output>
      </header>

      <div className="workspace">
        <section className="panel chat" aria-label="Study chat">
          <div
            className="thread"
            ref={thread}
            role="log"
            aria-label="Chat messages"
          >
            {messages.length === 0 && (
              <div className="introduction">
                <h2>What do you want to study?</h2>
                <p>Tell me the topic and how much time you have.</p>
                <div className="examples" aria-label="Example prompts">
                  {examples.map((example) => (
                    <button
                      key={example}
                      disabled={!canSend}
                      onClick={() => submit(example)}
                    >
                      {example}
                      <span aria-hidden="true">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => {
              const text = message.parts
                .filter((part) => part.type === "text")
                .map((part) => part.text)
                .join("");
              if (!text) return null;
              const user = message.role === "user";
              return (
                <article className="message" data-user={user} key={message.id}>
                  <span className="author">
                    {user ? "You" : "Study Sprint"}
                  </span>
                  <p>{text}</p>
                </article>
              );
            })}

            {working && <p className="feedback">Working on your reply…</p>}
          </div>

          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              submit(input);
            }}
          >
            {error && (
              <p className="error" role="alert">
                Couldn’t get a reply. Try sending your message again.
              </p>
            )}
            <label htmlFor="message" className="sr-only">
              Study message
            </label>
            <textarea
              id="message"
              placeholder="I have 30 minutes to study…"
              rows={2}
              maxLength={maxMessageLength}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  submit(input);
                }
              }}
            />
            {working ? (
              <button
                className="primary"
                type="button"
                onClick={() => void stop()}
              >
                Stop
              </button>
            ) : (
              <button
                className="primary"
                type="submit"
                disabled={!canSend || !input.trim()}
              >
                Send <span aria-hidden="true">↑</span>
              </button>
            )}
          </form>
        </section>

        <aside className="panel plan" aria-labelledby="plan-title">
          <h2 id="plan-title">Saved plan</h2>
          {savedPlan ? (
            <div aria-live="polite">
              <p className="duration">{savedPlan.totalMinutes} min</p>
              <h3>{savedPlan.title}</h3>
              <ol className="steps">
                {savedPlan.steps.map((step, index) => (
                  <li key={`${index}-${step.task}`}>
                    <span>{step.minutes} min</span>
                    {step.task}
                  </li>
                ))}
              </ol>
              <button
                className="secondary"
                disabled={!canSend}
                onClick={() => submit("Show me my saved plan.")}
              >
                Show in chat
              </button>
            </div>
          ) : (
            <p className="muted">
              Ask the chat to save a plan and it will appear here when you
              return.
            </p>
          )}
          {study.draftPlan && (
            <button
              className="secondary"
              disabled={!canSend}
              onClick={() => submit("Save the latest complete study plan.")}
            >
              Save latest plan
            </button>
          )}
        </aside>
      </div>
    </main>
  );
}
