import { z } from "zod";

export const planSchema = z.object({
  title: z.string().trim().min(1).max(100),
  totalMinutes: z.number().int().min(1).max(240),
  steps: z
    .array(
      z.object({
        minutes: z.number().int().min(1).max(240),
        task: z.string().trim().min(1).max(240)
      })
    )
    .min(1)
    .max(8)
});

export type StudyPlan = z.infer<typeof planSchema>;
export type StudyState = {
  draftPlan: StudyPlan | null;
  savedPlan: StudyPlan | null;
};

export function formatPlan(plan: StudyPlan) {
  const steps = plan.steps.map(
    (step, index) => `${index + 1}. ${step.minutes} min — ${step.task}`
  );
  return [`${plan.title} · ${plan.totalMinutes} min`, ...steps].join("\n");
}

export const maxMessageLength = 2000;
export const roomPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
