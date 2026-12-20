import "server-only";

import type { AiTutorSettingsRepository } from "@/modules/ai-tutor/settings";
import type { AiUsageRepository } from "@/modules/ai-tutor/usage";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { AssessmentRepository } from "@/modules/exam-preparation/assessments";
import type { ExamScheduleRepository } from "@/modules/exam-preparation/exams";

export interface StudentDataStores {
  practice: () => PracticeProgressRepository;
  exams: () => ExamScheduleRepository;
  assessments: () => AssessmentRepository;
  aiUsage: () => AiUsageRepository;
  aiTutorSettings: () => AiTutorSettingsRepository;
}

/**
 * Erase a student's data held outside the identity module. Used when a
 * parent deletes a student or their own account, and by the daily
 * retention job (ADR-021), so every path deletes the same data. A new
 * student collection must be added here and to the data export.
 */
export function studentDataErasers(
  stores: StudentDataStores,
): ((studentId: string) => Promise<void>)[] {
  return [
    (studentId) => stores.practice().deleteForStudent(studentId),
    (studentId) => stores.exams().deleteForStudent(studentId),
    (studentId) => stores.assessments().deleteForStudent(studentId),
    (studentId) => stores.aiUsage().deleteForStudent(studentId),
    (studentId) => stores.aiTutorSettings().deleteForStudent(studentId),
  ];
}
