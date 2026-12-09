import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getPracticeProgress } from "@/infrastructure/repositories";
import { revisionPlan } from "@/modules/adaptive-learning/revision";
import { assessAchievements } from "@/modules/gamification/achievements";
import {
  buildAssessmentHistory,
  loadQuestionDetails,
  recentAttempts,
} from "@/modules/learning-analytics/assessment-history";
import { loadMasteryOverview } from "@/modules/learning-analytics/mastery-overview";
import { loadProgressOverview } from "@/modules/learning-analytics/progress-overview";

/**
 * Practice progress for a student. Callers must first have proved access
 * with requireStudentAccess; the student ID is never taken on trust.
 */
export function getProgressOverview(studentId: string) {
  return loadProgressOverview(studentId, {
    catalog: getCurriculumCatalog(),
    progress: getPracticeProgress(),
  });
}

/**
 * The questions a student has answered correctly without help. Callers
 * must first use requireStudentAccess.
 */
export async function getQuestionsAnsweredOnOwn(studentId: string) {
  const records = await getPracticeProgress().listForStudent(studentId);
  return new Set(
    records
      .filter((record) => record.bestCorrectSupport === "independent")
      .map((record) => record.questionId),
  );
}

/** Mastery per objective. Callers must first use requireStudentAccess. */
export function getMasteryOverview(studentId: string) {
  return loadMasteryOverview(studentId, {
    catalog: getCurriculumCatalog(),
    progress: getPracticeProgress(),
  });
}

/**
 * Mastery per objective, when each practised one is due revision, and
 * XP and badges, all from one read of the student's attempts. With
 * `historyLimit`, also the most recent answers (for parents). Callers
 * must first use requireStudentAccess.
 */
export async function getLearningOverview(
  studentId: string,
  options: { historyLimit?: number } = {},
) {
  const catalog = getCurriculumCatalog();
  const progress = getPracticeProgress();
  const attempts = await progress.listAttemptsForStudent(studentId);
  const mastery = await loadMasteryOverview(studentId, {
    catalog,
    progress,
    attempts,
  });
  const now = new Date();
  const { historyLimit } = options;
  const history =
    historyLimit === undefined
      ? null
      : buildAssessmentHistory(
          attempts,
          await loadQuestionDetails(
            catalog,
            recentAttempts(attempts, historyLimit).map(
              (attempt) => attempt.questionId,
            ),
          ),
          historyLimit,
        );
  return {
    mastery,
    revision: revisionPlan(mastery, now),
    achievements: assessAchievements(
      attempts,
      mastery.map((row) => row.level),
      now,
    ),
    history,
  };
}
