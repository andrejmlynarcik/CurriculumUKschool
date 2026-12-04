import { describe, expect, it } from "vitest";

import type { Question } from "@/modules/curriculum/schema";

import {
  attemptRequestSchema,
  supportLevel,
  toPracticeQuestion,
} from "./practice";

const question: Question = {
  id: "ALG-004-Q001",
  objectiveId: "ALG-004",
  difficulty: "core",
  prompt: "Solve 3x + 5 = 20.",
  answer: { type: "equation_solution", variable: "x", value: 5 },
  explanation: "Subtract 5, then divide by 3: x = 5.",
  hints: ["Undo the + 5 first."],
  misconceptions: ["Divides before subtracting"],
  version: 1,
  status: "draft",
  origin: "ai_assisted",
};

describe("toPracticeQuestion", () => {
  it("never includes the answer, explanation or misconceptions", () => {
    const view = toPracticeQuestion(question);

    expect(view).toEqual({
      id: "ALG-004-Q001",
      prompt: "Solve 3x + 5 = 20.",
      difficulty: "core",
      hints: ["Undo the + 5 first."],
      input: { type: "equation", variable: "x" },
    });
    expect(JSON.stringify(view)).not.toContain("x = 5");
  });

  it("offers options for multiple choice without marking the right one", () => {
    const view = toPracticeQuestion({
      ...question,
      answer: {
        type: "multiple_choice",
        options: ["5n", "n + 5"],
        correctOptionIndex: 1,
      },
    });

    expect(view.input).toEqual({ type: "choice", options: ["5n", "n + 5"] });
  });
});

describe("supportLevel", () => {
  it("separates independent answers from assisted ones", () => {
    expect(supportLevel({ hintsUsed: 0, sawWorkedExample: false })).toBe(
      "independent",
    );
    expect(supportLevel({ hintsUsed: 2, sawWorkedExample: false })).toBe(
      "with_hints",
    );
    expect(supportLevel({ hintsUsed: 1, sawWorkedExample: true })).toBe(
      "after_worked_example",
    );
  });
});

describe("attemptRequestSchema", () => {
  it("rejects unknown fields and out-of-range values", () => {
    const valid = {
      response: { type: "text", text: "5" },
      hintsUsed: 0,
      sawWorkedExample: false,
    };
    expect(attemptRequestSchema.safeParse(valid).success).toBe(true);
    for (const invalid of [
      { ...valid, studentId: "someone-else" },
      { ...valid, hintsUsed: 4 },
      { ...valid, response: { type: "choice", optionIndex: -1 } },
      { ...valid, response: { type: "text", text: "9".repeat(201) } },
    ]) {
      expect(attemptRequestSchema.safeParse(invalid).success).toBe(false);
    }
  });
});
