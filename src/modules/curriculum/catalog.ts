import {
  verifiedStatuses,
  type ContentStatus,
  type Lesson,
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
  for (const topic of content.topics) {
    for (const objective of topic.objectives) {
      topicOfObjective.set(objective.id, topic.id);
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

/** A catalog over already-built subjects, e.g. for tests. */
export function staticCatalog(
  subjects: readonly CatalogSubject[],
): CurriculumCatalog {
  return {
    listSubjects: async () => subjects,
    getSubject: async (subjectId) =>
      subjects.find((subject) => subject.id === subjectId) ?? null,
    getTopic: async (subjectId, topicId) =>
      subjects
        .find((subject) => subject.id === subjectId)
        ?.topics.find((topic) => topic.id === topicId) ?? null,
  };
}
