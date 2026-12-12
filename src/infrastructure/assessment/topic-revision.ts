import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { topicRevisionSet } from "@/modules/adaptive-learning/topic-revision";

import {
  getLearningOverview,
  getQuestionsAnsweredOnOwn,
} from "./progress-overview";

/**
 * A student's revision set for one topic (M7 step 2), or null when the
 * topic has no practice questions. Callers must first have proved access
 * with requireStudentAccess; the student ID is never taken on trust.
 */
export async function getTopicRevision(
  studentId: string,
  subjectId: string,
  topicId: string,
) {
  const catalog = getCurriculumCatalog();
  const topic = await catalog.getTopic(subjectId, topicId);
  if (!topic) return null;
  const [questions, answeredOnOwn, overview] = await Promise.all([
    Promise.all(
      topic.lessons.map((lesson) => catalog.getLessonQuestions(lesson.id)),
    ).then((lists) => lists.flat()),
    getQuestionsAnsweredOnOwn(studentId),
    getLearningOverview(studentId),
  ]);
  const readiness = overview.readiness.find(
    (row) => row.subjectId === subjectId && row.topicId === topicId,
  );
  if (!readiness || questions.length === 0) return null;
  return {
    readiness,
    ...topicRevisionSet(readiness, questions, answeredOnOwn),
  };
}
