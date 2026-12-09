import {
  assessObjective,
  type ObjectiveMastery,
} from "@/modules/adaptive-learning/mastery";
import type {
  PracticeAttempt,
  PracticeProgressRepository,
} from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";

export interface ObjectiveMasteryRow extends ObjectiveMastery {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  statement: string;
  /** The first lesson that teaches the objective. */
  lessonId: string;
  lessonTitle: string;
  /** Objectives this one builds on (ADR-012). */
  prerequisiteIds: readonly string[];
}

/**
 * Mastery of every catalogued objective that has practice questions,
 * in teaching order (ADR-010). Computed from the recorded attempts each
 * time it is read, so a change to the rules applies to all evidence.
 */
export async function loadMasteryOverview(
  studentId: string,
  dependencies: {
    catalog: CurriculumCatalog;
    progress: PracticeProgressRepository;
    /** The student's attempts, if already read. */
    attempts?: readonly PracticeAttempt[];
  },
): Promise<ObjectiveMasteryRow[]> {
  const { catalog } = dependencies;
  const [subjects, attempts] = await Promise.all([
    catalog.listSubjects(),
    dependencies.attempts ??
      dependencies.progress.listAttemptsForStudent(studentId),
  ]);

  const rows: ObjectiveMasteryRow[] = [];
  const seen = new Set<string>();
  for (const subject of subjects) {
    for (const topic of subject.topics) {
      for (const lesson of topic.lessons) {
        const questions = await catalog.getLessonQuestions(lesson.id);
        for (const objective of lesson.objectives) {
          if (seen.has(objective.id)) continue;
          const own: Question[] = questions.filter(
            (question) => question.objectiveId === objective.id,
          );
          if (own.length === 0) continue;
          seen.add(objective.id);
          rows.push({
            subjectId: subject.id,
            subjectName: subject.name,
            topicId: topic.id,
            topicName: topic.name,
            statement: objective.statement,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            prerequisiteIds: objective.prerequisiteIds,
            ...assessObjective(objective.id, attempts, own),
          });
        }
      }
    }
  }
  return rows;
}
