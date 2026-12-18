import { z } from "zod";

import type { Graph } from "@/modules/curriculum/graph";
import type { Question } from "@/modules/curriculum/schema";

import type { StudentResponse } from "./marking";

/**
 * A question as the browser sees it: no answer, no explanation and no
 * hints. The explanation contains the answer, so it is only sent after
 * the question is answered correctly or the student asks to see how.
 * Hints are sent one at a time when asked for, so the server knows
 * which answers had help.
 */
export interface PracticeQuestion {
  id: string;
  prompt: string;
  /** A graph that goes with the prompt. It never shows the answer. */
  figure?: Graph;
  difficulty: Question["difficulty"];
  hintCount: number;
  /** Already answered correctly without help: practised again (ADR-013). */
  review: boolean;
  input:
    | { type: "choice"; options: readonly string[] }
    | { type: "number" }
    | { type: "equation"; variable: string };
}

export function toPracticeQuestion(
  question: Question,
  review = false,
): PracticeQuestion {
  const { answer } = question;
  return {
    id: question.id,
    prompt: question.prompt,
    ...(question.figure ? { figure: question.figure } : {}),
    difficulty: question.difficulty,
    hintCount: question.hints.length,
    review,
    input:
      answer.type === "multiple_choice"
        ? { type: "choice", options: answer.options }
        : answer.type === "numeric"
          ? { type: "number" }
          : { type: "equation", variable: answer.variable },
  };
}

/**
 * How much help the student had (CLAUDE.md section 12). Independent
 * answers are kept apart from assisted ones in all evidence.
 */
export const supportLevels = [
  "independent",
  "with_hints",
  "after_worked_example",
] as const;

export type SupportLevel = (typeof supportLevels)[number];

export const attemptRequestSchema = z.strictObject({
  response: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("choice"), optionIndex: z.int().min(0) }),
    z.strictObject({ type: z.literal("text"), text: z.string().max(200) }),
  ]),
}) satisfies z.ZodType<{ response: StudentResponse }>;

export type AttemptRequest = z.infer<typeof attemptRequestSchema>;

/** Which hint to show: 0 for the first. */
export const hintRequestSchema = z.strictObject({
  index: z.int().min(0).max(9),
});
