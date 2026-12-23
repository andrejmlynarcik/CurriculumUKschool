import {
  summariseLesson,
  type LessonProgress,
  type PracticeProgressRepository,
} from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";

export interface LessonProgressRow {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  lessonId: string;
  lessonTitle: string;
  progress: LessonProgress;
}

/**
 * A student's practice progress for every catalogued lesson that has
 * practice questions, in teaching order. Records for questions no
 * longer in the catalogue are left out.
 */
export async function loadProgressOverview(
  studentId: string,
  dependencies: {
    catalog: CurriculumCatalog;
    progress: PracticeProgressRepository;
  },
): Promise<LessonProgressRow[]> {
  const { catalog } = dependencies;
  const [subjects, records] = await Promise.all([
    catalog.listSubjects(),
    dependencies.progress.listForStudent(studentId),
  ]);
  const byQuestion = new Map(
    records.map((record) => [record.questionId, record]),
  );

  const rows: LessonProgressRow[] = [];
  for (const subject of subjects) {
    for (const topic of subject.topics) {
      for (const lesson of topic.lessons) {
        const questions = await catalog.getLessonQuestions(lesson.id);
        if (questions.length === 0) continue;
        rows.push({
          subjectId: subject.id,
          subjectName: subject.name,
          topicId: topic.id,
          topicName: topic.name,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          progress: summariseLesson(
            questions.map((question) => question.id),
            byQuestion,
          ),
        });
      }
    }
  }
  return rows;
}
