import type { MasteryLevel } from "@/modules/adaptive-learning/mastery";
import { masteryLevels } from "@/modules/adaptive-learning/mastery";
import type { PracticeAttempt } from "@/modules/assessment/progress";

/**
 * XP and badges (ADR-014). They reward effort and are kept apart from
 * mastery (CLAUDE.md section 12): XP never raises a mastery level, and
 * mastery evidence never depends on XP. Computed from recorded attempts
 * when read; nothing is stored.
 */
export const xpRules = {
  /** A correct answer given without hints or a worked example. */
  correctOnOwn: 10,
  /** A correct answer given with help. */
  correctWithHelp: 5,
  /** Badges count days in this time zone. */
  timeZone: "Europe/London",
};

export const badges = [
  {
    id: "first_steps",
    name: "First steps",
    description: "Practise for the first time.",
  },
  {
    id: "streak_3",
    name: "Three in a row",
    description: "Practise on 3 days in a row.",
  },
  {
    id: "confident",
    name: "Feeling confident",
    description: "Reach Confident in a learning objective.",
  },
  {
    id: "mastered",
    name: "Mastered it",
    description: "Reach Mastered in a learning objective.",
  },
] as const;

export type BadgeId = (typeof badges)[number]["id"];

export interface Achievements {
  xp: number;
  /** Days in a row with practice, ending today or yesterday. */
  currentStreak: number;
  earned: ReadonlySet<BadgeId>;
}

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: xpRules.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "2026-12-08" for the London calendar day of `date`. */
export function dayOf(date: Date): string {
  return dayFormat.format(date);
}

function shiftDay(day: string, by: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}

const previousDay = (day: string) => shiftDay(day, -1);

function longestStreak(days: ReadonlySet<string>): number {
  let longest = 0;
  for (const day of days) {
    // Count only from the first day of each run.
    if (days.has(previousDay(day))) continue;
    let length = 1;
    while (days.has(shiftDay(day, length))) length++;
    longest = Math.max(longest, length);
  }
  return longest;
}

/**
 * Each question earns XP once a day, for its best correct answer, so
 * answering the same question again and again does not add up.
 */
export function totalXp(attempts: readonly PracticeAttempt[]): number {
  const best = new Map<string, number>();
  for (const attempt of attempts) {
    if (attempt.result !== "correct") continue;
    const points =
      attempt.support === "independent"
        ? xpRules.correctOnOwn
        : xpRules.correctWithHelp;
    const key = `${dayOf(attempt.at)}|${attempt.questionId}`;
    best.set(key, Math.max(best.get(key) ?? 0, points));
  }
  return [...best.values()].reduce((sum, points) => sum + points, 0);
}

function currentStreak(days: ReadonlySet<string>, now: Date): number {
  let day = dayOf(now);
  if (!days.has(day)) day = previousDay(day);
  let length = 0;
  while (days.has(day)) {
    length++;
    day = previousDay(day);
  }
  return length;
}

const atLeast = (level: MasteryLevel, target: MasteryLevel) =>
  masteryLevels.indexOf(level) >= masteryLevels.indexOf(target);

export function assessAchievements(
  attempts: readonly PracticeAttempt[],
  levels: readonly MasteryLevel[],
  now: Date,
): Achievements {
  const days = new Set(attempts.map((attempt) => dayOf(attempt.at)));
  const earned = new Set<BadgeId>();
  if (attempts.length > 0) earned.add("first_steps");
  if (longestStreak(days) >= 3) earned.add("streak_3");
  if (levels.some((level) => atLeast(level, "confident"))) {
    earned.add("confident");
  }
  if (levels.some((level) => atLeast(level, "mastered"))) {
    earned.add("mastered");
  }
  return {
    xp: totalXp(attempts),
    currentStreak: currentStreak(days, now),
    earned,
  };
}
