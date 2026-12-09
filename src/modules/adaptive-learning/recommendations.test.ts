import { describe, expect, it } from "vitest";

import type { PracticeAttempt } from "@/modules/assessment/progress";

import type { MasteryLevel } from "./mastery";
import {
  knowledgeGaps,
  recommendations,
  type ObjectiveForAdvice,
} from "./recommendations";
import type { RevisionSchedule } from "./revision";

const objective = (
  id: string,
  level: MasteryLevel,
  overrides: Partial<ObjectiveForAdvice> = {},
): ObjectiveForAdvice => ({
  objectiveId: id,
  statement: `Objective ${id}`,
  lessonTitle: `Lesson ${id}`,
  prerequisiteIds: [],
  level,
  independentQuestions: level === "not_started" || level === "beginner" ? 0 : 1,
  lastPractisedAt: level === "not_started" ? null : new Date(),
  ...overrides,
});

let minute = 0;
const answer = (
  objectiveId: string,
  result: PracticeAttempt["result"],
  support: PracticeAttempt["support"] = "independent",
): PracticeAttempt => ({
  studentId: "student-1",
  questionId: `${objectiveId}-Q001`,
  questionVersion: 1,
  objectiveId,
  result,
  support,
  at: new Date(Date.UTC(2026, 11, 8, 10, minute++)),
});

const schedule = (due: boolean): RevisionSchedule => ({
  objectiveId: "",
  dueAt: new Date("2026-12-08T10:00:00Z"),
  due,
  reason: "Revision reason.",
});

describe("knowledgeGaps", () => {
  it("finds objectives practised but never answered without help", () => {
    const gaps = knowledgeGaps(
      [objective("A", "beginner"), objective("B", "not_started")],
      [answer("A", "incorrect"), answer("A", "correct", "with_hints")],
    );
    expect(gaps).toEqual([
      {
        objective: expect.objectContaining({ objectiveId: "A" }),
        kind: "not_on_own_yet",
        reason:
          "2 answers, 1 correct, but none correct without hints or a worked example yet.",
      },
    ]);
  });

  it("finds recent mistakes in an objective answered on their own before", () => {
    const gaps = knowledgeGaps(
      [objective("A", "developing"), objective("B", "developing")],
      [
        answer("A", "correct"),
        answer("A", "incorrect"),
        answer("A", "correct"),
        answer("A", "incorrect"),
        // B: an old mistake, then two correct answers.
        answer("B", "incorrect"),
        answer("B", "incorrect"),
        answer("B", "correct"),
        answer("B", "correct"),
      ],
    );
    expect(gaps).toEqual([
      {
        objective: expect.objectContaining({ objectiveId: "A" }),
        kind: "recent_mistakes",
        reason: "2 of the latest 3 answers were not correct.",
      },
    ]);
  });

  it("finds nothing without answers", () => {
    expect(knowledgeGaps([objective("A", "not_started")], [])).toEqual([]);
  });
});

describe("recommendations", () => {
  it("puts gaps first, then due revision, then the next lesson", () => {
    const objectives = [
      objective("A", "beginner"),
      objective("B", "confident"),
      objective("C", "not_started", { prerequisiteIds: ["B"] }),
    ];
    const gaps = knowledgeGaps(objectives, [answer("A", "incorrect")]);
    const result = recommendations(objectives, gaps, [
      // A is due too, but already recommended as a gap.
      { ...objectives[0]!, revision: schedule(true) },
      { ...objectives[1]!, revision: schedule(true) },
    ]);

    expect(
      result.map(({ kind, action, reason }) => ({ kind, action, reason })),
    ).toEqual([
      {
        kind: "practise_again",
        action: "Practise Lesson A again, trying without hints first",
        reason:
          "1 answer, 0 correct, but none correct without hints or a worked example yet.",
      },
      { kind: "revise", action: "Revise Lesson B", reason: "Revision reason." },
      {
        kind: "start",
        action: "Start Lesson C",
        reason: "What it builds on is at Confident or above.",
      },
    ]);
  });

  it("does not suggest starting a lesson whose prerequisites are not ready", () => {
    const objectives = [
      objective("A", "developing"),
      objective("B", "not_started", { prerequisiteIds: ["A"] }),
      objective("C", "not_started"),
    ];
    const result = recommendations(
      objectives,
      [],
      [{ ...objectives[0]!, revision: schedule(false) }],
    );
    expect(result.map((r) => r.action)).toEqual(["Start Lesson C"]);
    expect(result[0]?.reason).toBe(
      "It is the next lesson, and it builds on nothing earlier here.",
    );
  });

  it("suggests the first lesson to a student who has not started", () => {
    const objectives = [
      objective("A", "not_started"),
      objective("B", "not_started", { prerequisiteIds: ["A"] }),
    ];
    expect(recommendations(objectives, [], []).map((r) => r.action)).toEqual([
      "Start Lesson A",
    ]);
  });

  it("shows at most 3", () => {
    const objectives = ["A", "B", "C", "D"].map((id) =>
      objective(id, "beginner"),
    );
    const gaps = knowledgeGaps(
      objectives,
      ["A", "B", "C", "D"].map((id) => answer(id, "incorrect")),
    );
    expect(recommendations(objectives, gaps, [])).toHaveLength(3);
  });
});
