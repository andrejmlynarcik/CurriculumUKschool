import type { PracticeAttempt } from "@/modules/assessment/progress";
import type { Question } from "@/modules/curriculum/schema";

/**
 * Mastery of one learning objective (CURRICULUM_STRATEGY.md section 10,
 * ADR-010). Deterministic and explainable: the level comes from fixed
 * rules over recorded attempts, and every level says why.
 *
 * Only answers given on the student's own count (CLAUDE.md section 12).
 * Formal mastery counts only reviewed questions (approved or published,
 * at the version answered); anything else is a practice estimate.
 */
export const masteryLevels = [
  "not_started",
  "beginner",
  "developing",
  "confident",
  "proficient",
  "mastered",
] as const;

export type MasteryLevel = (typeof masteryLevels)[number];

/** The rules, in one place so they can be reviewed and tuned. */
export const masteryRules = {
  /** Different questions answered on their own for Confident. */
  confidentQuestions: 2,
  /** Difficulties that show knowledge applied, for Proficient. */
  applyingDifficulties: ["apply", "challenge"] as readonly string[],
  /** Days between own answers that show knowledge was kept. */
  retentionDays: 7,
};

const reviewedStatuses: readonly string[] = ["approved", "published"];
const dayMs = 24 * 60 * 60 * 1000;

export interface ObjectiveMastery {
  objectiveId: string;
  /** From all practice, reviewed questions or not. */
  level: MasteryLevel;
  /** From reviewed questions only: the formal mastery record. */
  formalLevel: MasteryLevel;
  /**
   * True when reviewed questions alone support `level`. False makes
   * `level` a practice estimate, never formal mastery.
   */
  formal: boolean;
  /** Different questions answered correctly on their own. */
  independentQuestions: number;
  /** Questions the objective has in the catalogue. */
  questionCount: number;
  /** Why the level was given, in words a student and parent understand. */
  reason: string;
  /** The latest answer to the objective's questions, if any. */
  lastPractisedAt: Date | null;
  /** The latest correct answer given without help, if any. */
  lastOwnAnswerAt: Date | null;
}

interface Evidence {
  level: MasteryLevel;
  independentQuestions: number;
  reason: string;
}

function assess(
  attempts: readonly PracticeAttempt[],
  questions: ReadonlyMap<string, Question>,
): Evidence {
  if (attempts.length === 0) {
    return {
      level: "not_started",
      independentQuestions: 0,
      reason: "Not practised yet.",
    };
  }
  const own = attempts.filter(
    (attempt) =>
      attempt.result === "correct" && attempt.support === "independent",
  );
  const ownQuestions = new Set(own.map((attempt) => attempt.questionId));
  const count = ownQuestions.size;
  const questionWord = (n: number) => (n === 1 ? "question" : "questions");

  if (count === 0) {
    return {
      level: "beginner",
      independentQuestions: 0,
      reason: "Practised, but no question answered without help yet.",
    };
  }
  if (count < masteryRules.confidentQuestions) {
    return {
      level: "developing",
      independentQuestions: count,
      reason: `${count} ${questionWord(count)} answered without help; ${masteryRules.confidentQuestions} different questions needed for Confident.`,
    };
  }
  const applied = [...ownQuestions].some((id) =>
    masteryRules.applyingDifficulties.includes(
      questions.get(id)?.difficulty ?? "",
    ),
  );
  if (!applied) {
    return {
      level: "confident",
      independentQuestions: count,
      reason: `${count} ${questionWord(count)} answered without help. Answer an "apply" or "challenge" question without help for Proficient.`,
    };
  }
  const times = own.map((attempt) => attempt.at.getTime());
  const kept =
    Math.max(...times) - Math.min(...times) >=
    masteryRules.retentionDays * dayMs;
  if (!kept) {
    return {
      level: "proficient",
      independentQuestions: count,
      reason: `Applied without help. Answer again without help at least ${masteryRules.retentionDays} days after the first time to show it is remembered.`,
    };
  }
  return {
    level: "mastered",
    independentQuestions: count,
    reason: `Applied without help, and remembered over ${masteryRules.retentionDays} days or more.`,
  };
}

/** A question counts formally only if reviewed at the version answered. */
export function isReviewedEvidence(
  attempt: PracticeAttempt,
  questions: ReadonlyMap<string, Question>,
): boolean {
  const question = questions.get(attempt.questionId);
  return (
    question !== undefined &&
    question.version === attempt.questionVersion &&
    reviewedStatuses.includes(question.status)
  );
}

/**
 * The mastery of one objective from the student's attempts. `questions`
 * are the objective's current catalogued questions; attempts on other
 * questions are ignored.
 */
export function assessObjective(
  objectiveId: string,
  attempts: readonly PracticeAttempt[],
  questions: readonly Question[],
): ObjectiveMastery {
  const byId = new Map(
    questions
      .filter((question) => question.objectiveId === objectiveId)
      .map((question) => [question.id, question]),
  );
  const relevant = attempts.filter((attempt) => byId.has(attempt.questionId));
  const reviewed = relevant.filter((attempt) =>
    isReviewedEvidence(attempt, byId),
  );

  // Unreviewed answers can raise the estimate, never formal mastery.
  const all = assess(relevant, byId);
  const formalLevel = assess(reviewed, byId).level;
  const latest = (list: readonly PracticeAttempt[]) =>
    list.length === 0
      ? null
      : new Date(Math.max(...list.map((attempt) => attempt.at.getTime())));
  return {
    objectiveId,
    ...all,
    lastPractisedAt: latest(relevant),
    lastOwnAnswerAt: latest(
      relevant.filter(
        (attempt) =>
          attempt.result === "correct" && attempt.support === "independent",
      ),
    ),
    formalLevel,
    formal: all.level !== "not_started" && formalLevel === all.level,
    questionCount: byId.size,
  };
}
