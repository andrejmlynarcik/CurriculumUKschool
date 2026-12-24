import type { PracticeAttempt } from "@/modules/assessment/progress";

import { masteryLevels, type MasteryLevel } from "./mastery";
import { prerequisiteRules } from "./prerequisites";
import type { RevisionSchedule } from "./revision";

/**
 * Knowledge gaps and next steps (M5, ADR-015). Deterministic and
 * explainable: each gap and each recommendation says why, from the
 * recorded answers and the mastery levels (ADR-010).
 */
export const gapRules = {
  /** The latest answers to an objective that are looked at. */
  recentAnswers: 3,
  /** Wrong answers among them that make a gap. */
  recentMistakes: 2,
  /** The most recommendations shown at once. */
  maxRecommendations: 3,
};

export interface ObjectiveForAdvice {
  objectiveId: string;
  statement: string;
  lessonTitle: string;
  prerequisiteIds: readonly string[];
  level: MasteryLevel;
  independentQuestions: number;
  lastPractisedAt: Date | null;
}

export type GapKind = "not_on_own_yet" | "recent_mistakes";

export interface KnowledgeGap<T extends ObjectiveForAdvice> {
  objective: T;
  kind: GapKind;
  reason: string;
}

export type RecommendationKind = "practise_again" | "revise" | "start";

export interface Recommendation<T extends ObjectiveForAdvice> {
  objective: T;
  kind: RecommendationKind;
  /** What to do, e.g. "Practise One-step equations again". */
  action: string;
  reason: string;
}

const rank = (level: MasteryLevel) => masteryLevels.indexOf(level);

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Practised objectives that are not secure yet, in teaching order:
 *
 * - not_on_own_yet: answered, but no question answered correctly
 *   without help yet
 * - recent_mistakes: answered on their own before, but at least 2 of
 *   the latest 3 answers were wrong
 */
export function knowledgeGaps<T extends ObjectiveForAdvice>(
  objectives: readonly T[],
  attempts: readonly PracticeAttempt[],
): KnowledgeGap<T>[] {
  const byObjective = new Map<string, PracticeAttempt[]>();
  for (const attempt of attempts) {
    const list = byObjective.get(attempt.objectiveId) ?? [];
    list.push(attempt);
    byObjective.set(attempt.objectiveId, list);
  }

  const gaps: KnowledgeGap<T>[] = [];
  for (const objective of objectives) {
    const answers = byObjective.get(objective.objectiveId) ?? [];
    if (answers.length === 0) continue;

    if (objective.independentQuestions === 0) {
      const correct = answers.filter((a) => a.result === "correct").length;
      gaps.push({
        objective,
        kind: "not_on_own_yet",
        reason:
          `${plural(answers.length, "answer")}, ${correct} correct, ` +
          "but none correct without hints or a worked example yet.",
      });
      continue;
    }

    const recent = [...answers]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, gapRules.recentAnswers);
    const wrong = recent.filter((a) => a.result === "incorrect").length;
    if (wrong >= gapRules.recentMistakes) {
      gaps.push({
        objective,
        kind: "recent_mistakes",
        reason: `${wrong} of the latest ${recent.length} answers were not correct.`,
      });
    }
  }
  return gaps;
}

/**
 * The subject practised most recently first, then the others, each in
 * teaching order, so that the next lesson to start is in the subject the
 * student is working on. Unchanged when nothing has been practised.
 */
export function currentSubjectFirst<
  T extends Pick<ObjectiveForAdvice, "lastPractisedAt"> & { subjectId: string },
>(objectives: readonly T[]): T[] {
  let latest: T | undefined;
  for (const objective of objectives) {
    if (
      objective.lastPractisedAt &&
      (!latest?.lastPractisedAt ||
        objective.lastPractisedAt > latest.lastPractisedAt)
    ) {
      latest = objective;
    }
  }
  const current = (o: T) => o.subjectId === latest?.subjectId;
  return [
    ...objectives.filter(current),
    ...objectives.filter((o) => !current(o)),
  ];
}

/**
 * Up to 3 next steps, most important first:
 *
 * 1. practise again: each knowledge gap
 * 2. revise: each objective due revision (ADR-011) that is not a gap
 * 3. start: the first objective not started, in teaching order, whose
 *    prerequisites are all at Confident or above (ADR-012)
 */
export function recommendations<T extends ObjectiveForAdvice>(
  objectives: readonly T[],
  gaps: readonly KnowledgeGap<T>[],
  revision: readonly (T & { revision: RevisionSchedule })[],
): Recommendation<T>[] {
  const result: Recommendation<T>[] = [];
  const used = new Set<string>();
  const add = (recommendation: Recommendation<T>) => {
    if (used.has(recommendation.objective.objectiveId)) return;
    used.add(recommendation.objective.objectiveId);
    result.push(recommendation);
  };

  for (const gap of gaps) {
    add({
      objective: gap.objective,
      kind: "practise_again",
      action: `Practise ${gap.objective.lessonTitle} again, trying without hints first`,
      reason: gap.reason,
    });
  }
  for (const due of revision) {
    if (!due.revision.due) continue;
    add({
      objective: due,
      kind: "revise",
      action: `Revise ${due.lessonTitle}`,
      reason: due.revision.reason,
    });
  }

  const levels = new Map(objectives.map((o) => [o.objectiveId, o.level]));
  const ready = (objective: T) =>
    objective.prerequisiteIds.every((id) => {
      const level = levels.get(id);
      // A prerequisite with no questions cannot be assessed: no block.
      return (
        level === undefined || rank(level) >= rank(prerequisiteRules.readyLevel)
      );
    });
  const next = objectives.find(
    (objective) => objective.level === "not_started" && ready(objective),
  );
  if (next) {
    add({
      objective: next,
      kind: "start",
      action: `Start ${next.lessonTitle}`,
      reason: next.prerequisiteIds.some((id) => levels.has(id))
        ? "What it builds on is at Confident or above."
        : "It is the next lesson, and it builds on nothing earlier here.",
    });
  }

  return result.slice(0, gapRules.maxRecommendations);
}
