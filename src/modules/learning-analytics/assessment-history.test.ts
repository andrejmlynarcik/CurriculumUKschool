import { describe, expect, it } from "vitest";

import type { PracticeAttempt } from "@/modules/assessment/progress";
import { buildCatalog, staticCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";

import {
  buildAssessmentHistory,
  loadQuestionDetails,
  type QuestionDetails,
} from "./assessment-history";

const attempt = (
  questionId: string,
  at: string,
  result: PracticeAttempt["result"] = "correct",
  support: PracticeAttempt["support"] = "independent",
): PracticeAttempt => ({
  studentId: "student-1",
  questionId,
  questionVersion: 1,
  objectiveId: "ALG-001",
  result,
  support,
  at: new Date(at),
});

const details = new Map<string, QuestionDetails>([
  [
    "ALG-001-Q001",
    {
      prompt: "Solve x + 1 = 2.",
      topicName: "Algebra",
      objectiveStatement: "An outcome.",
    },
  ],
]);

describe("buildAssessmentHistory", () => {
  it("groups answers by London day, newest first, with day totals", () => {
    const history = buildAssessmentHistory(
      [
        attempt("ALG-001-Q001", "2026-12-07T09:00:00Z", "incorrect"),
        attempt(
          "ALG-001-Q001",
          "2026-12-07T09:05:00Z",
          "correct",
          "with_hints",
        ),
        // London is on GMT in winter, so 23:30 UTC is still 7 December.
        attempt("ALG-001-Q001", "2026-12-07T23:30:00Z"),
        attempt("ALG-001-Q001", "2026-12-08T10:00:00Z"),
      ],
      details,
      10,
    );

    expect(history.totalAnswers).toBe(4);
    expect(history.shownAnswers).toBe(4);
    expect(history.days.map((day) => day.day)).toEqual([
      "2026-12-08",
      "2026-12-07",
    ]);
    expect(history.days[1]).toMatchObject({
      answered: 3,
      correct: 2,
      correctOnOwn: 1,
    });
    expect(history.days[1]?.entries.map((entry) => entry.at)).toEqual([
      new Date("2026-12-07T23:30:00Z"),
      new Date("2026-12-07T09:05:00Z"),
      new Date("2026-12-07T09:00:00Z"),
    ]);
    expect(history.days[0]?.entries[0]).toEqual({
      at: new Date("2026-12-08T10:00:00Z"),
      questionId: "ALG-001-Q001",
      prompt: "Solve x + 1 = 2.",
      topicName: "Algebra",
      objectiveStatement: "An outcome.",
      result: "correct",
      support: "independent",
    });
  });

  it("uses London summer time for the day", () => {
    const history = buildAssessmentHistory(
      [attempt("ALG-001-Q001", "2026-06-07T23:30:00Z")],
      details,
      10,
    );
    expect(history.days[0]?.day).toBe("2026-06-08");
  });

  it("shows only the most recent answers, but counts the whole day", () => {
    const history = buildAssessmentHistory(
      [
        attempt("ALG-001-Q001", "2026-12-06T09:00:00Z"),
        attempt("ALG-001-Q001", "2026-12-07T09:00:00Z", "incorrect"),
        attempt("ALG-001-Q001", "2026-12-07T10:00:00Z"),
      ],
      details,
      1,
    );
    expect(history.shownAnswers).toBe(1);
    expect(history.totalAnswers).toBe(3);
    expect(history.days).toHaveLength(1);
    expect(history.days[0]).toMatchObject({
      day: "2026-12-07",
      answered: 2,
      correct: 1,
    });
    expect(history.days[0]?.entries).toHaveLength(1);
  });

  it("keeps answers to questions no longer in use, without details", () => {
    const history = buildAssessmentHistory(
      [attempt("OLD-Q001", "2026-12-07T09:00:00Z")],
      details,
      10,
    );
    expect(history.days[0]?.entries[0]).toMatchObject({
      questionId: "OLD-Q001",
      prompt: null,
      topicName: null,
      objectiveStatement: null,
    });
  });

  it("is empty with no answers", () => {
    expect(buildAssessmentHistory([], details, 10)).toEqual({
      days: [],
      totalAnswers: 0,
      shownAnswers: 0,
    });
  });
});

describe("loadQuestionDetails", () => {
  it("describes catalogued questions and leaves out unknown ones", async () => {
    const versioned = {
      version: 1,
      status: "draft" as const,
      origin: "human" as const,
    };
    const question: Question = {
      id: "ALG-001-Q001",
      objectiveId: "ALG-001",
      difficulty: "core",
      prompt: "Solve x + 1 = 2.",
      answer: { type: "equation_solution", variable: "x", value: 1 },
      explanation: "Subtract 1.",
      hints: [],
      misconceptions: [],
      ...versioned,
    };
    const subjects = buildCatalog(
      {
        subjects: [
          {
            kind: "subject",
            id: "mathematics",
            name: "Mathematics",
            keyStage: "KS3",
            yearGroup: 8,
          },
        ],
        topics: [
          {
            kind: "topic",
            id: "algebra",
            subjectId: "mathematics",
            name: "Algebra",
            order: 1,
            objectives: [
              {
                id: "ALG-001",
                statement: "An outcome.",
                prerequisiteIds: [],
                ...versioned,
              },
            ],
          },
        ],
        lessons: [
          {
            kind: "lesson",
            id: "ALG-001-L01",
            title: "Lesson",
            objectiveIds: ["ALG-001"],
            contentFile: "l.md",
            estimatedMinutes: 20,
            ...versioned,
          },
        ],
      },
      { includeUnreviewed: true },
    );
    const catalog = staticCatalog(subjects, new Map(), [question]);

    const loaded = await loadQuestionDetails(catalog, [
      "ALG-001-Q001",
      "OLD-Q001",
    ]);
    expect([...loaded.entries()]).toEqual([...details.entries()]);
  });
});
