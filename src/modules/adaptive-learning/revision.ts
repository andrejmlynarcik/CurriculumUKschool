import type { MasteryLevel } from "./mastery";

/**
 * Revision scheduling (ADR-011). Deterministic and explainable: an
 * objective is due for revision a fixed number of days after the
 * evidence it rests on, and the gap grows as the level rises (spaced
 * practice).
 */
export const revisionRules = {
  /** Days after the last answer, while nothing was answered unaided. */
  beginnerDays: 1,
  /** Days after the last own answer, by level. */
  daysAfterOwnAnswer: {
    developing: 2,
    confident: 4,
    // Matches the 7 days that Mastered needs (ADR-010).
    proficient: 7,
    mastered: 21,
  } satisfies Partial<Record<MasteryLevel, number>>,
};

const dayMs = 24 * 60 * 60 * 1000;

export interface RevisionInput {
  objectiveId: string;
  level: MasteryLevel;
  lastPractisedAt: Date | null;
  lastOwnAnswerAt: Date | null;
}

export interface RevisionSchedule {
  objectiveId: string;
  dueAt: Date;
  due: boolean;
  /** Why it is scheduled then, in plain words. */
  reason: string;
}

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

const levelWords: Record<MasteryLevel, string> = {
  not_started: "not started",
  beginner: "Beginner",
  developing: "Developing",
  confident: "Confident",
  proficient: "Proficient",
  mastered: "Mastered",
};

/** When an objective should be revised; null if it was never practised. */
export function scheduleRevision(
  input: RevisionInput,
  now: Date,
): RevisionSchedule | null {
  const { level } = input;
  let from: Date;
  let gap: number;
  let reason: string;
  if (level === "not_started" || input.lastPractisedAt === null) {
    return null;
  }
  if (level === "beginner" || input.lastOwnAnswerAt === null) {
    from = input.lastPractisedAt;
    gap = revisionRules.beginnerDays;
    reason = `Not answered without help yet: try again ${days(gap)} after practising.`;
  } else {
    from = input.lastOwnAnswerAt;
    gap = revisionRules.daysAfterOwnAnswer[level];
    reason = `${levelWords[level]}: revise ${days(gap)} after the last answer without help.`;
  }
  const dueAt = new Date(from.getTime() + gap * dayMs);
  return {
    objectiveId: input.objectiveId,
    dueAt,
    due: dueAt.getTime() <= now.getTime(),
    reason,
  };
}

/**
 * Every practised objective's revision, the most overdue first. Ties keep
 * teaching order.
 */
export function revisionPlan<T extends RevisionInput>(
  objectives: readonly T[],
  now: Date,
): (T & { revision: RevisionSchedule })[] {
  return objectives
    .flatMap((objective) => {
      const revision = scheduleRevision(objective, now);
      return revision ? [{ ...objective, revision }] : [];
    })
    .sort((a, b) => a.revision.dueAt.getTime() - b.revision.dueAt.getTime());
}
