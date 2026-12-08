import { describe, expect, it } from "vitest";

import { revisionPlan, scheduleRevision, type RevisionInput } from "./revision";

const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n, 10));

const input = (overrides: Partial<RevisionInput>): RevisionInput => ({
  objectiveId: "ALG-004",
  level: "developing",
  lastPractisedAt: day(0),
  lastOwnAnswerAt: day(0),
  ...overrides,
});

describe("scheduleRevision", () => {
  it("does not schedule objectives never practised", () => {
    expect(
      scheduleRevision(
        input({
          level: "not_started",
          lastPractisedAt: null,
          lastOwnAnswerAt: null,
        }),
        day(30),
      ),
    ).toBeNull();
  });

  it("asks a beginner to try again a day after practising", () => {
    const revision = scheduleRevision(
      input({
        level: "beginner",
        lastPractisedAt: day(3),
        lastOwnAnswerAt: null,
      }),
      day(3),
    );
    expect(revision).toEqual({
      objectiveId: "ALG-004",
      dueAt: day(4),
      due: false,
      reason:
        "Not answered without help yet: try again 1 day after practising.",
    });
  });

  it("spaces revision further apart as the level rises", () => {
    const dueDay = (level: RevisionInput["level"]) =>
      scheduleRevision(input({ level }), day(0))?.dueAt;
    expect(dueDay("developing")).toEqual(day(2));
    expect(dueDay("confident")).toEqual(day(4));
    expect(dueDay("proficient")).toEqual(day(7));
    expect(dueDay("mastered")).toEqual(day(21));
  });

  it("counts from the last answer without help, not the last attempt", () => {
    const revision = scheduleRevision(
      input({
        level: "confident",
        lastOwnAnswerAt: day(0),
        lastPractisedAt: day(3),
      }),
      day(4),
    );
    expect(revision).toMatchObject({ dueAt: day(4), due: true });
    expect(revision?.reason).toBe(
      "Confident: revise 4 days after the last answer without help.",
    );
  });
});

describe("revisionPlan", () => {
  it("lists practised objectives, most overdue first", () => {
    const plan = revisionPlan(
      [
        input({ objectiveId: "A", level: "proficient" }),
        input({
          objectiveId: "B",
          level: "not_started",
          lastPractisedAt: null,
          lastOwnAnswerAt: null,
        }),
        input({ objectiveId: "C", level: "developing" }),
        input({ objectiveId: "D", level: "developing" }),
      ],
      day(5),
    );
    expect(plan.map((item) => [item.objectiveId, item.revision.due])).toEqual([
      ["C", true],
      ["D", true],
      ["A", false],
    ]);
  });
});
