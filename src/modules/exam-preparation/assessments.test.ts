import { describe, expect, it } from "vitest";

import {
  chooseQuestions,
  isOver,
  latestAnswerAt,
  minutesAllowed,
  scoreAssessment,
} from "./assessments";

/** n questions per objective, in teaching order: A1, A2, ... */
const questions = (objectives: string[], n: number) =>
  objectives.flatMap((objectiveId) =>
    Array.from({ length: n }, (_, i) => ({
      id: `${objectiveId}${i + 1}`,
      objectiveId,
    })),
  );

const ids = (list: { id: string }[]) => list.map((q) => q.id);

describe("minutesAllowed", () => {
  it("allows 1.5 minutes a question, rounded up", () => {
    expect(minutesAllowed(10)).toBe(15);
    expect(minutesAllowed(20)).toBe(30);
    expect(minutesAllowed(3)).toBe(5);
  });

  it("adds extra time, rounded up", () => {
    expect(minutesAllowed(10, 25)).toBe(19);
    expect(minutesAllowed(10, 50)).toBe(23);
    expect(minutesAllowed(20, 50)).toBe(45);
  });
});

describe("isOver", () => {
  const endsAt = new Date("2026-12-13T10:15:00Z");
  it("allows 30 seconds after the end for the network", () => {
    expect(latestAnswerAt({ endsAt })).toEqual(
      new Date("2026-12-13T10:15:30Z"),
    );
    const at = (time: string) => new Date(`2026-12-13T${time}Z`);
    expect(isOver({ endsAt, finishedAt: null }, at("10:15:30"))).toBe(false);
    expect(isOver({ endsAt, finishedAt: null }, at("10:15:31"))).toBe(true);
    expect(isOver({ endsAt, finishedAt: at("10:05:00") }, at("10:06:00"))).toBe(
      true,
    );
  });
});

describe("chooseQuestions", () => {
  it("covers every objective before taking a second from any", () => {
    const chosen = chooseQuestions(questions(["A", "B", "C"], 3), new Set(), 5);
    expect(ids(chosen)).toEqual(["A1", "A2", "B1", "B2", "C1"]);
  });

  it("returns them in teaching order", () => {
    const chosen = chooseQuestions(questions(["A", "B"], 2), new Set(), 3);
    expect(ids(chosen)).toEqual(["A1", "A2", "B1"]);
  });

  it("prefers questions not in an earlier assessment", () => {
    const chosen = chooseQuestions(
      questions(["A", "B"], 3),
      new Set(["A1", "B1", "B2"]),
      2,
    );
    expect(ids(chosen)).toEqual(["A2", "B3"]);
  });

  it("uses every question when there are fewer than asked for", () => {
    const chosen = chooseQuestions(questions(["A"], 2), new Set(), 10);
    expect(ids(chosen)).toEqual(["A1", "A2"]);
  });

  it("ignores duplicates", () => {
    const qs = questions(["A"], 2);
    expect(ids(chooseQuestions([...qs, ...qs], new Set(), 10))).toEqual([
      "A1",
      "A2",
    ]);
  });
});

describe("scoreAssessment", () => {
  it("counts answered and correct questions, per objective", () => {
    const at = new Date();
    const score = scoreAssessment({
      questions: [
        { questionId: "A1", questionVersion: 1, objectiveId: "A" },
        { questionId: "A2", questionVersion: 1, objectiveId: "A" },
        { questionId: "B1", questionVersion: 1, objectiveId: "B" },
      ],
      results: {
        A1: { result: "correct", answeredAt: at },
        B1: { result: "incorrect", answeredAt: at },
      },
    });
    expect(score).toEqual({
      questions: 3,
      answered: 2,
      correct: 1,
      byObjective: [
        { objectiveId: "A", questions: 2, correct: 1 },
        { objectiveId: "B", questions: 1, correct: 0 },
      ],
    });
  });
});
