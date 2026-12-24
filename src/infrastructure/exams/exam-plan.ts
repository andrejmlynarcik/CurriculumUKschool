import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getExamSchedules } from "@/infrastructure/repositories";
import type {
  ObjectiveForReadiness,
  TopicReadiness,
} from "@/modules/adaptive-learning/exam-readiness";
import { examOverview } from "@/modules/exam-preparation/exam-overview";
import { londonDay } from "@/modules/exam-preparation/exams";

export interface SubjectOption {
  id: string;
  name: string;
  topics: { id: string; name: string }[];
}

/**
 * A student's exams with days left and topic readiness, whether the
 * student may add their own, and the subjects and topics to choose
 * from. Callers must first use requireStudentAccess (ADR-017).
 */
export async function getExamPlan(
  studentId: string,
  readiness: readonly TopicReadiness<ObjectiveForReadiness>[],
) {
  const exams = getExamSchedules();
  const [list, settings, catalogSubjects] = await Promise.all([
    exams.listForStudent(studentId),
    exams.getSettings(studentId),
    getCurriculumCatalog().listSubjects(),
  ]);
  const subjects: SubjectOption[] = catalogSubjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    topics: subject.topics.map((topic) => ({ id: topic.id, name: topic.name })),
  }));
  return {
    ...examOverview(list, readiness, subjects, londonDay(new Date())),
    studentMayEdit: settings.studentMayEdit,
    extraTimePercent: settings.extraTimePercent,
    extraTimeConsentAt: settings.extraTimeConsentAt,
    extraTimeAgreed: settings.extraTimeAgreedAt !== null,
    subjects,
  };
}
