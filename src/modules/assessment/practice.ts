import { z } from "zod";

import type { Question } from "@/modules/curriculum/schema";

import type { StudentResponse } from "./marking";

/**
 * A question as the browser sees it: no answer and no explanation.
 * The explanation contains the answer, so it is only sent after the
 * question is answered correctly or the student asks to see how.
 */
export interface PracticeQuestion {
  id: string;
  prompt: string;
  difficulty: Question["difficulty"];
  hints: readonly string[];
  input:
    | { type: "choice"; options: readonly string[] }
    | { type: "number" }
    | { type: "equation"; variable: string };
}

export function toPracticeQuestion(question: Question): PracticeQuestion {
  const { answer } = question;
  return {
    id: question.id,
    prompt: question.prompt,
    difficulty: question.difficulty,
    hints: question.hints,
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

export function supportLevel(support: {
  hintsUsed: number;
  sawWorkedExample: boolean;
}): SupportLevel {
  if (support.sawWorkedExample) return "after_worked_example";
  return support.hintsUsed > 0 ? "with_hints" : "independent";
}

export const attemptRequestSchema = z.strictObject({
  response: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("choice"), optionIndex: z.int().min(0) }),
    z.strictObject({ type: z.literal("text"), text: z.string().max(200) }),
  ]),
  hintsUsed: z.int().min(0).max(3),
  sawWorkedExample: z.boolean(),
}) satisfies z.ZodType<{
  response: StudentResponse;
  hintsUsed: number;
  sawWorkedExample: boolean;
}>;

export type AttemptRequest = z.infer<typeof attemptRequestSchema>;
