import { masteryLevels, type MasteryLevel } from "./mastery";

/**
 * Exam readiness per topic (M7, ADR-016). Deterministic and explainable:
 * a topic's readiness comes from its objectives' mastery levels
 * (ADR-010), revision schedule (ADR-011) and knowledge gaps (ADR-015),
 * and always says why. Computed when read; nothing is stored.
 */
export const readinessLevels = [
  "not_started",
  "building",
  "nearly_ready",
  "ready",
] as const;

export type ReadinessLevel = (typeof readinessLevels)[number];

/** The rules, in one place so they can be reviewed and tuned. */
export const readinessRules = {
  /** The mastery level an objective needs to count towards readiness. */
  secureFrom: "confident" as MasteryLevel,
  /** The most objectives listed under "work on next". */
  maxToWorkOn: 3,
};

export interface ObjectiveForReadiness {
  objectiveId: string;
  statement: string;
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  level: MasteryLevel;
  /** True when reviewed questions alone support `level` (ADR-010). */
  formal: boolean;
  lastPractisedAt: Date | null;
}

export type ObjectiveConcern =
  "not_started" | "below_secure" | "knowledge_gap" | "revision_due";

export interface ObjectiveToWorkOn<T extends ObjectiveForReadiness> {
  objective: T;
  concern: ObjectiveConcern;
}

export interface TopicReadiness<T extends ObjectiveForReadiness> {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  level: ReadinessLevel;
  /** Objectives in the topic with practice questions. */
  objectives: number;
  /** Objectives at Confident or above, with no gap and no revision due. */
  secure: number;
  /**
   * True when every objective's level rests on reviewed questions only.
   * False makes the readiness a practice estimate.
   */
  formal: boolean;
  /** Why, in words a student and parent understand. */
  reason: string;
  /**
   * The objectives to work on first: practised ones, then ones not
   * started, each in teaching order.
   */
  toWorkOn: ObjectiveToWorkOn<T>[];
}

const rank = (level: MasteryLevel) => masteryLevels.indexOf(level);

const levelWords: Record<MasteryLevel, string> = {
  not_started: "Not started",
  beginner: "Beginner",
  developing: "Developing",
  confident: "Confident",
  proficient: "Proficient",
  mastered: "Mastered",
};

/** Why an objective is not secure yet, in words. */
export function concernText(
  concern: ObjectiveConcern,
  level: MasteryLevel,
): string {
  switch (concern) {
    case "not_started":
      return "not practised yet";
    case "below_secure":
      return `at ${levelWords[level]}; needs ${levelWords[readinessRules.secureFrom]}`;
    case "knowledge_gap":
      return "recent answers show a gap";
    case "revision_due":
      return "due for revision";
  }
}

const objectivesWord = (n: number) =>
  `${n} ${n === 1 ? "objective" : "objectives"}`;

/**
 * Readiness of every topic that has practice questions, in teaching
 * order. Objectives must be in teaching order; `gapIds` and `dueIds` are
 * the objectives with a knowledge gap and with revision due.
 *
 * - not_started: no objective in the topic practised yet
 * - building: at least one objective below Confident
 * - nearly_ready: all at Confident or above, but a gap or revision due
 * - ready: all at Confident or above, with no gap and nothing due
 */
export function topicReadiness<T extends ObjectiveForReadiness>(
  objectives: readonly T[],
  gapIds: ReadonlySet<string>,
  dueIds: ReadonlySet<string>,
): TopicReadiness<T>[] {
  const topics = new Map<string, T[]>();
  for (const objective of objectives) {
    const key = `${objective.subjectId}/${objective.topicId}`;
    const list = topics.get(key) ?? [];
    list.push(objective);
    topics.set(key, list);
  }

  return [...topics.values()].map((rows) => {
    const first = rows[0]!;
    const concerns: ObjectiveToWorkOn<T>[] = [];
    for (const objective of rows) {
      const concern: ObjectiveConcern | null = !objective.lastPractisedAt
        ? "not_started"
        : rank(objective.level) < rank(readinessRules.secureFrom)
          ? "below_secure"
          : gapIds.has(objective.objectiveId)
            ? "knowledge_gap"
            : dueIds.has(objective.objectiveId)
              ? "revision_due"
              : null;
      if (concern) concerns.push({ objective, concern });
    }

    const secure = rows.length - concerns.length;
    const practised = rows.some((row) => row.lastPractisedAt);
    const allConfident = concerns.every(
      (item) =>
        item.concern === "knowledge_gap" || item.concern === "revision_due",
    );
    const level: ReadinessLevel = !practised
      ? "not_started"
      : concerns.length === 0
        ? "ready"
        : allConfident
          ? "nearly_ready"
          : "building";

    const counted = `${secure} of ${objectivesWord(rows.length)} secure`;
    const reason =
      level === "not_started"
        ? `No objective in ${first.topicName} has been practised yet.`
        : level === "ready"
          ? `All ${objectivesWord(rows.length)} at ${levelWords[readinessRules.secureFrom]} or above, with no gaps and no revision due.`
          : level === "nearly_ready"
            ? `${counted}. All are at ${levelWords[readinessRules.secureFrom]} or above, but some need revision or show recent mistakes.`
            : `${counted}. Some objectives are not at ${levelWords[readinessRules.secureFrom]} yet.`;

    return {
      subjectId: first.subjectId,
      subjectName: first.subjectName,
      topicId: first.topicId,
      topicName: first.topicName,
      level,
      objectives: rows.length,
      secure,
      // An objective not started rests on no answers, reviewed or not.
      formal: rows.every((row) => row.formal || row.level === "not_started"),
      reason,
      // Practised objectives first: they are closest to secure.
      toWorkOn: [
        ...concerns.filter((item) => item.concern !== "not_started"),
        ...concerns.filter((item) => item.concern === "not_started"),
      ].slice(0, readinessRules.maxToWorkOn),
    };
  });
}
