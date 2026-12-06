import { describe, expect, it } from "vitest";

import { lessHelp, summariseLesson, type QuestionProgress } from "./progress";

const record = (
  questionId: string,
  bestCorrectSupport: QuestionProgress["bestCorrectSupport"],
  lastPractisedAt: string,
): QuestionProgress => ({
  studentId: "student-1",
  questionId,
  objectiveId: "ALG-001",
  attempts: 1,
  bestCorrectSupport,
  hintsViewed: 0,
  solutionViewed: false,
  lastPractisedAt: new Date(lastPractisedAt),
});

describe("lessHelp", () => {
  it("prefers the answer that needed less help", () => {
    expect(lessHelp("with_hints", "independent")).toBe("independent");
    expect(lessHelp("after_worked_example", "with_hints")).toBe("with_hints");
    expect(lessHelp(null, "after_worked_example")).toBe("after_worked_example");
    expect(lessHelp("with_hints", null)).toBe("with_hints");
  });
});

describe("summariseLesson", () => {
  it("counts correct and independent answers for the lesson's questions only", () => {
    const progress = new Map(
      [
        record("Q1", "independent", "2026-12-01T10:00:00Z"),
        record("Q2", "with_hints", "2026-12-03T10:00:00Z"),
        record("Q3", null, "2026-12-02T10:00:00Z"),
        // Another lesson's question.
        record("Q9", "independent", "2026-12-04T10:00:00Z"),
      ].map((r) => [r.questionId, r]),
    );

    expect(summariseLesson(["Q1", "Q2", "Q3", "Q4"], progress)).toEqual({
      questionCount: 4,
      correct: 2,
      independent: 1,
      lastPractisedAt: new Date("2026-12-03T10:00:00Z"),
    });
  });

  it("is empty before any practice", () => {
    expect(summariseLesson(["Q1"], new Map())).toEqual({
      questionCount: 1,
      correct: 0,
      independent: 0,
      lastPractisedAt: null,
    });
  });
});
