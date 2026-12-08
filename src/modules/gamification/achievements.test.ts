import { describe, expect, it } from "vitest";

import type { PracticeAttempt } from "@/modules/assessment/progress";

import { assessAchievements, dayOf, totalXp } from "./achievements";

// 10:00 UTC is 10:00 in London in December.
const day = (n: number, hour = 10) => new Date(Date.UTC(2026, 11, 1 + n, hour));

function attempt(overrides: Partial<PracticeAttempt> = {}): PracticeAttempt {
  return {
    studentId: "student-1",
    questionId: "Q1",
    questionVersion: 1,
    objectiveId: "ALG-004",
    result: "correct",
    support: "independent",
    at: day(0),
    ...overrides,
  };
}

describe("totalXp", () => {
  it("rewards correct answers, more for answers given on their own", () => {
    expect(
      totalXp([
        attempt({ questionId: "Q1" }),
        attempt({ questionId: "Q2", support: "with_hints" }),
        attempt({ questionId: "Q3", support: "after_worked_example" }),
        attempt({ questionId: "Q4", result: "incorrect" }),
      ]),
    ).toBe(20);
  });

  it("counts each question once a day, at its best", () => {
    expect(
      totalXp([
        attempt({ support: "with_hints" }),
        attempt(),
        attempt({ at: day(0, 15) }),
        attempt({ at: day(1) }),
      ]),
    ).toBe(20);
  });
});

describe("dayOf", () => {
  it("uses London days", () => {
    // 23:30 UTC on 30 June is 00:30 on 1 July in London (BST).
    expect(dayOf(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07-01");
    expect(dayOf(new Date("2026-12-31T23:30:00Z"))).toBe("2026-12-31");
  });
});

describe("assessAchievements", () => {
  it("gives nothing before any practice", () => {
    const result = assessAchievements([], [], day(0));
    expect(result).toEqual({ xp: 0, currentStreak: 0, earned: new Set() });
  });

  it("awards badges for practice, streaks and mastery levels", () => {
    const attempts = [day(0), day(1), day(2), day(5)].map((at) =>
      attempt({ at }),
    );
    const result = assessAchievements(
      attempts,
      ["beginner", "proficient"],
      day(6),
    );
    expect([...result.earned]).toEqual([
      "first_steps",
      "streak_3",
      "confident",
    ]);
    // Practised yesterday (day 5) but not the day before.
    expect(result.currentStreak).toBe(1);
  });

  it("keeps a streak alive until the end of the next day", () => {
    const attempts = [day(1), day(2)].map((at) => attempt({ at }));
    expect(assessAchievements(attempts, [], day(2)).currentStreak).toBe(2);
    expect(assessAchievements(attempts, [], day(3)).currentStreak).toBe(2);
    expect(assessAchievements(attempts, [], day(4)).currentStreak).toBe(0);
    expect(
      assessAchievements(attempts, [], day(4)).earned.has("streak_3"),
    ).toBe(false);
  });

  it("awards Mastered only for a mastered objective", () => {
    expect(
      assessAchievements([attempt()], ["mastered"], day(0)).earned,
    ).toEqual(new Set(["first_steps", "confident", "mastered"]));
  });
});
