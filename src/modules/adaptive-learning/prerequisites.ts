import { masteryLevels, type MasteryLevel } from "./mastery";

/**
 * Prerequisite checks (ADR-012). Deterministic and only advice: a lesson
 * is never locked. A prerequisite is ready once the student is at least
 * Confident in it (ADR-010).
 */
export const prerequisiteRules = {
  readyLevel: "confident" as MasteryLevel,
};

const rank = (level: MasteryLevel) => masteryLevels.indexOf(level);

export interface PrerequisiteMastery {
  objectiveId: string;
  statement: string;
  level: MasteryLevel;
}

/**
 * The prerequisites of `objectives` the student is not ready in yet, in
 * the order they are listed, without repeats. Prerequisites taught in
 * the same lesson, or with no questions to assess them (absent from
 * `mastery`), are left out.
 */
export function prerequisitesToReview<T extends PrerequisiteMastery>(
  objectives: readonly { id: string; prerequisiteIds: readonly string[] }[],
  mastery: ReadonlyMap<string, T>,
): T[] {
  const inLesson = new Set(objectives.map((objective) => objective.id));
  const seen = new Set<string>();
  const result: T[] = [];
  for (const objective of objectives) {
    for (const id of objective.prerequisiteIds) {
      if (inLesson.has(id) || seen.has(id)) continue;
      seen.add(id);
      const record = mastery.get(id);
      if (record && rank(record.level) < rank(prerequisiteRules.readyLevel)) {
        result.push(record);
      }
    }
  }
  return result;
}
