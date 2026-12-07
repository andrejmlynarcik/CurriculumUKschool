import { describe, expect, it } from "vitest";

import type { PracticeAttempt } from "@/modules/assessment/progress";
import type { Question } from "@/modules/curriculum/schema";

import { assessObjective, isReviewedEvidence } from "./mastery";

const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n, 10));

function question(id: string, overrides: Partial<Question> = {}): Question {
  return {
    id,
    objectiveId: "ALG-004",
    difficulty: "core",
    prompt: "Solve it.",
    answer: { type: "numeric", value: 5 },
    explanation: "Because.",
    hints: [],
    misconceptions: [],
    version: 1,
    status: "approved",
    origin: "human",
    review: { reviewedBy: "Teacher", reviewedAt: "2026-11-01" },
    ...overrides,
  } as Question;
}

const questions = [
  question("Q1"),
  question("Q2"),
  question("Q3", { difficulty: "apply" }),
];

function attempt(
  questionId: string,
  overrides: Partial<PracticeAttempt> = {},
): PracticeAttempt {
  return {
    studentId: "student-1",
    questionId,
    questionVersion: 1,
    objectiveId: "ALG-004",
    result: "correct",
    support: "independent",
    at: day(0),
    ...overrides,
  };
}

const assess = (attempts: PracticeAttempt[], bank = questions) =>
  assessObjective("ALG-004", attempts, bank);

describe("assessObjective", () => {
  it("is not started without attempts", () => {
    expect(assess([])).toMatchObject({
      level: "not_started",
      formal: false,
      questionCount: 3,
      independentQuestions: 0,
    });
  });

  it("stays Beginner while every answer needed help or was wrong", () => {
    expect(
      assess([
        attempt("Q1", { result: "incorrect" }),
        attempt("Q2", { support: "with_hints" }),
        attempt("Q3", { support: "after_worked_example" }),
      ]).level,
    ).toBe("beginner");
  });

  it("moves up the levels with own answers, application and time", () => {
    expect(assess([attempt("Q1")]).level).toBe("developing");
    // The same question twice is still one question.
    expect(assess([attempt("Q1"), attempt("Q1", { at: day(1) })]).level).toBe(
      "developing",
    );
    expect(assess([attempt("Q1"), attempt("Q2")]).level).toBe("confident");
    expect(assess([attempt("Q1"), attempt("Q3")]).level).toBe("proficient");
    expect(
      assess([attempt("Q1"), attempt("Q3"), attempt("Q2", { at: day(6) })])
        .level,
    ).toBe("proficient");
    expect(
      assess([attempt("Q1"), attempt("Q3"), attempt("Q2", { at: day(7) })]),
    ).toMatchObject({
      level: "mastered",
      formal: true,
      formalLevel: "mastered",
      independentQuestions: 3,
    });
  });

  it("explains every level", () => {
    expect(assess([attempt("Q1")]).reason).toBe(
      "1 question answered without help; 2 different questions needed for Confident.",
    );
    expect(assess([attempt("Q1"), attempt("Q2")]).reason).toContain(
      '"apply" or "challenge"',
    );
  });

  it("ignores other objectives' questions", () => {
    expect(assess([attempt("Q9", { objectiveId: "ALG-001" })]).level).toBe(
      "not_started",
    );
  });

  it("never counts unreviewed questions as formal mastery", () => {
    const drafts = questions.map((q) => ({ ...q, status: "draft" as const }));
    expect(assess([attempt("Q1"), attempt("Q3")], drafts)).toMatchObject({
      level: "proficient",
      formalLevel: "not_started",
      formal: false,
    });

    // Reviewed Q1 alone is formal Developing; draft Q3 only lifts the
    // estimate.
    const mixed = [questions[0]!, questions[1]!, drafts[2]!];
    expect(assess([attempt("Q1"), attempt("Q3")], mixed)).toMatchObject({
      level: "proficient",
      formalLevel: "developing",
      formal: false,
    });
  });

  it("counts an answer formally only at the reviewed version", () => {
    const bank = new Map([["Q1", question("Q1", { version: 2 })]]);
    expect(isReviewedEvidence(attempt("Q1"), bank)).toBe(false);
    expect(
      isReviewedEvidence(attempt("Q1", { questionVersion: 2 }), bank),
    ).toBe(true);
    expect(isReviewedEvidence(attempt("Q2"), bank)).toBe(false);
  });
});
