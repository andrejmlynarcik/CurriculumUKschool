import { describe, expect, it } from "vitest";

import type { Question } from "@/modules/curriculum/schema";

import {
  attemptRequestSchema,
  hintRequestSchema,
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
  it("never includes the answer, explanation, hints or misconceptions", () => {
    const view = toPracticeQuestion(question);

    expect(view).toEqual({
      id: "ALG-004-Q001",
      prompt: "Solve 3x + 5 = 20.",
      difficulty: "core",
      hintCount: 1,
      review: false,
      input: { type: "equation", variable: "x" },
    });
    expect(JSON.stringify(view)).not.toContain("x = 5");
    expect(JSON.stringify(view)).not.toContain("Undo");
  });

  it("passes on a question's graph", () => {
    const figure = {
      kind: "coordinate" as const,
      description: "The line y = x.",
      x: { min: -2, max: 2, step: 1 },
      y: { min: -2, max: 2, step: 1 },
      lines: [
        {
          points: [
            [-2, -2],
            [2, 2],
          ] as [number, number][],
        },
      ],
      points: [],
    };
    expect(toPracticeQuestion({ ...question, figure }).figure).toEqual(figure);
    expect(toPracticeQuestion(question)).not.toHaveProperty("figure");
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

describe("attemptRequestSchema", () => {
  it("rejects unknown fields and out-of-range values", () => {
    const valid = { response: { type: "text", text: "5" } };
    expect(attemptRequestSchema.safeParse(valid).success).toBe(true);
    for (const invalid of [
      { ...valid, studentId: "someone-else" },
      // Help is the server's record, never the browser's claim.
      { ...valid, hintsUsed: 0, sawWorkedExample: false },
      { ...valid, response: { type: "choice", optionIndex: -1 } },
      { ...valid, response: { type: "text", text: "9".repeat(201) } },
    ]) {
      expect(attemptRequestSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe("hintRequestSchema", () => {
  it("accepts a hint number and nothing else", () => {
    expect(hintRequestSchema.safeParse({ index: 0 }).success).toBe(true);
    for (const invalid of [
      {},
      { index: -1 },
      { index: 1.5 },
      { index: "0" },
      { index: 0, studentId: "someone-else" },
    ]) {
      expect(hintRequestSchema.safeParse(invalid).success).toBe(false);
    }
  });
});
