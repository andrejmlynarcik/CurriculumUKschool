import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getPracticeProgress } from "@/infrastructure/repositories";
import { revisionPlan } from "@/modules/adaptive-learning/revision";
import { assessAchievements } from "@/modules/gamification/achievements";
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
 * XP and badges, all from one read of the student's attempts. Callers
 * must first use requireStudentAccess.
 */
export async function getLearningOverview(studentId: string) {
  const progress = getPracticeProgress();
  const attempts = await progress.listAttemptsForStudent(studentId);
  const mastery = await loadMasteryOverview(studentId, {
    catalog: getCurriculumCatalog(),
    progress,
    attempts,
  });
  const now = new Date();
  return {
    mastery,
    revision: revisionPlan(mastery, now),
    achievements: assessAchievements(
      attempts,
      mastery.map((row) => row.level),
      now,
    ),
  };
}
