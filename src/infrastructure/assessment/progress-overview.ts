import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getPracticeProgress } from "@/infrastructure/repositories";
import { revisionPlan } from "@/modules/adaptive-learning/revision";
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

/** Mastery per objective, and when each practised one is due revision. */
export async function getMasteryAndRevision(studentId: string) {
  const mastery = await getMasteryOverview(studentId);
  return { mastery, revision: revisionPlan(mastery, new Date()) };
}
