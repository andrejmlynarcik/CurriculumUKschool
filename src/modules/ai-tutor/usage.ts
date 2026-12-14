import { dayOf } from "@/modules/gamification/achievements";

/**
 * Daily AI tutor allowance per student (ADR-019). Only a count is kept:
 * no prompts, answers or replies. Days are London calendar days, as for
 * streaks, so the allowance resets at local midnight.
 */
export const aiUsageRules = {
  dailyLimit: 20,
  /** Counters are kept this long after their day, then expire. */
  keepDays: 2,
} as const;

export { dayOf as usageDayOf };

export type AiUsageDecision =
  | { allowed: true; used: number; remaining: number }
  | { allowed: false; used: number; remaining: 0 };

export interface AiUsageRepository {
  /**
   * Counts one AI request for the student on `day` ("YYYY-MM-DD") if
   * they are under `limit`, atomically. A refused request is not counted.
   */
  consume(
    studentId: string,
    day: string,
    limit: number,
  ): Promise<AiUsageDecision>;
  /** Requests counted for the student on `day`. */
  usedOn(studentId: string, day: string): Promise<number>;
  /** Removes every counter for the student (account deletion). */
  deleteForStudent(studentId: string): Promise<void>;
}

/** The decision for one more request, given how many were already used. */
export function decideUsage(used: number, limit: number): AiUsageDecision {
  if (used >= limit) return { allowed: false, used, remaining: 0 };
  return { allowed: true, used: used + 1, remaining: limit - used - 1 };
}

/** The UTC instant after which a counter for `day` may be deleted. */
export function usageExpiresAt(day: string): Date {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1 + aiUsageRules.keepDays);
  return date;
}
