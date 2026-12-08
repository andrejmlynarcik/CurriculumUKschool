import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getPracticeProgress } from "@/infrastructure/repositories";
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

/** Mastery per objective. Callers must first use requireStudentAccess. */
export function getMasteryOverview(studentId: string) {
  return loadMasteryOverview(studentId, {
    catalog: getCurriculumCatalog(),
    progress: getPracticeProgress(),
  });
}
