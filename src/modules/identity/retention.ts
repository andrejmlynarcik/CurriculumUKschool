/**
 * Retention of student accounts (ADR-021). A student who has not signed
 * in for 12 months is deleted with all their data. From 11 months, a
 * linked parent is warned and can keep the account, which restarts the
 * 12 months. Only the student's own sign-ins count.
 */
export const retentionRules = {
  warnAfterMonths: 11,
  deleteAfterMonths: 12,
} as const;

/** The same moment `months` calendar months later (UTC), clamped to the month's end. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export interface RetentionStatus {
  /** When the account is deleted unless the student signs in first. */
  deleteOn: Date;
  /** True from 11 months without activity: the parent is warned. */
  warn: boolean;
}

export function retentionStatus(activeAt: Date, now: Date): RetentionStatus {
  return {
    deleteOn: addMonths(activeAt, retentionRules.deleteAfterMonths),
    warn: addMonths(activeAt, retentionRules.warnAfterMonths) <= now,
  };
}

/** Accounts last active before this moment are due for deletion. */
export function inactiveBefore(now: Date): Date {
  return addMonths(now, -retentionRules.deleteAfterMonths);
}
