import type { LessonBlock } from "./lesson-markdown";
import {
  verifiedStatuses,
  type ContentStatus,
  type Lesson,
  type Question,
  type Subject,
  type Topic,
} from "./schema";

/**
 * The read-only view of the curriculum that navigation needs: subjects,
 * their topics ("learning worlds") and each topic's lessons, in teaching
 * order. Bodies, answers and review details are not part of it.
 */
export interface CatalogLesson {
  id: string;
  title: string;
  estimatedMinutes: number;
  objectiveIds: readonly string[];
  /** What the student will be able to do, in objective order. */
  objectives: readonly {
    id: string;
    statement: string;
    /** Objectives to know first (CURRICULUM_FORMAT.md). */
    prerequisiteIds: readonly string[];
  }[];
  /** True until an educational reviewer approves the lesson. */
  unreviewed: boolean;
}

export interface CatalogTopic {
  id: string;
  subjectId: string;
  name: string;
  lessons: readonly CatalogLesson[];
}

export interface CatalogSubject {
  id: string;
  name: string;
  topics: readonly CatalogTopic[];
}

export interface CurriculumCatalog {
  listSubjects(): Promise<readonly CatalogSubject[]>;
  getSubject(subjectId: string): Promise<CatalogSubject | null>;
  getTopic(subjectId: string, topicId: string): Promise<CatalogTopic | null>;
  /** A catalogued lesson's body, or null when the lesson is not listed. */
  getLessonBody(lessonId: string): Promise<readonly LessonBlock[] | null>;
  /**
   * Practice questions for a catalogued lesson's objectives, in teaching
   * order; empty when the lesson is not listed. Includes answers: for
   * server-side use only.
   */
  getLessonQuestions(lessonId: string): Promise<readonly Question[]>;
  /** A question that belongs to a catalogued lesson, or null. */
  getQuestion(questionId: string): Promise<Question | null>;
}

export interface CatalogOptions {
  /**
   * Show lessons that no reviewer has approved yet (marked as such).
   * Never in production: students there only see verified content.
   */
  includeUnreviewed: boolean;
}

const isVerified = (status: ContentStatus) => verifiedStatuses.includes(status);

/** Builds the catalog from validated curriculum content. */
export function buildCatalog(
  content: {
    subjects: readonly Subject[];
    topics: readonly Topic[];
    lessons: readonly Lesson[];
  },
  { includeUnreviewed }: CatalogOptions,
): CatalogSubject[] {
  const topicOfObjective = new Map<string, string>();
  const statements = new Map<string, string>();
  const prerequisites = new Map<string, readonly string[]>();
  for (const topic of content.topics) {
    for (const objective of topic.objectives) {
      topicOfObjective.set(objective.id, topic.id);
      statements.set(objective.id, objective.statement);
      prerequisites.set(objective.id, objective.prerequisiteIds);
    }
  }

  const lessonsByTopic = new Map<string, CatalogLesson[]>();
  for (const lesson of content.lessons) {
    if (lesson.status === "retired") continue;
    if (!includeUnreviewed && !isVerified(lesson.status)) continue;
    // A lesson belongs to the topic of its first objective.
    const topicId = topicOfObjective.get(lesson.objectiveIds[0] ?? "");
    if (!topicId) continue;
    const list = lessonsByTopic.get(topicId) ?? [];
    list.push({
      id: lesson.id,
      title: lesson.title,
      estimatedMinutes: lesson.estimatedMinutes,
      objectiveIds: lesson.objectiveIds,
      objectives: lesson.objectiveIds.map((id) => ({
        id,
        statement: statements.get(id) ?? "",
        prerequisiteIds: prerequisites.get(id) ?? [],
      })),
      unreviewed: !isVerified(lesson.status),
    });
    lessonsByTopic.set(topicId, list);
  }

  return [...content.subjects]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((subject) => ({
      id: subject.id,
      name: subject.name,
      topics: content.topics
        .filter((topic) => topic.subjectId === subject.id)
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
        .map((topic) => ({
          id: topic.id,
          subjectId: subject.id,
          name: topic.name,
          // Lesson IDs follow objective order: ALG-001-L01, ALG-003-L01...
          lessons: (lessonsByTopic.get(topic.id) ?? []).sort((a, b) =>
            a.id.localeCompare(b.id),
          ),
        }))
        .filter((topic) => topic.lessons.length > 0),
    }))
    .filter((subject) => subject.topics.length > 0);
}

const difficultyOrder: Record<Question["difficulty"], number> = {
  core: 0,
  apply: 1,
  challenge: 2,
};

/**
 * The questions students may practise: never retired ones, and in
 * production only reviewed ones (the same rule as lessons).
 */
export function listQuestions(
  questions: readonly Question[],
  { includeUnreviewed }: CatalogOptions,
): Question[] {
  return questions.filter(
    (question) =>
      question.status !== "retired" &&
      (includeUnreviewed || isVerified(question.status)),
  );
}

/**
 * A catalog over already-built subjects, e.g. for tests. A body is only
 * served for a lesson the catalog lists, so unreviewed lessons left out
 * in production stay unreachable even when their body was loaded.
 */
export function staticCatalog(
  subjects: readonly CatalogSubject[],
  bodies: ReadonlyMap<string, readonly LessonBlock[]> = new Map(),
  questions: readonly Question[] = [],
): CurriculumCatalog {
  const lessons = new Map(
    subjects.flatMap((subject) =>
      subject.topics.flatMap((topic) => topic.lessons.map((l) => [l.id, l])),
    ),
  );
  const listed = new Set(lessons.keys());
  const questionsFor = (lesson: CatalogLesson) =>
    questions
      .filter((question) => lesson.objectiveIds.includes(question.objectiveId))
      .sort(
        (a, b) =>
          lesson.objectiveIds.indexOf(a.objectiveId) -
            lesson.objectiveIds.indexOf(b.objectiveId) ||
          difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty] ||
          a.id.localeCompare(b.id),
      );
  const practised = new Map(
    [...lessons.values()].flatMap((lesson) =>
      questionsFor(lesson).map((question) => [question.id, question]),
    ),
  );
  return {
    getLessonQuestions: async (lessonId) => {
      const lesson = lessons.get(lessonId);
      return lesson ? questionsFor(lesson) : [];
    },
    getQuestion: async (questionId) => practised.get(questionId) ?? null,
    getLessonBody: async (lessonId) =>
      listed.has(lessonId) ? (bodies.get(lessonId) ?? null) : null,
    listSubjects: async () => subjects,
    getSubject: async (subjectId) =>
      subjects.find((subject) => subject.id === subjectId) ?? null,
    getTopic: async (subjectId, topicId) =>
      subjects
        .find((subject) => subject.id === subjectId)
        ?.topics.find((topic) => topic.id === topicId) ?? null,
  };
}
