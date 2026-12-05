import {
  curriculumFileSchema,
  verifiedStatuses,
  type CurriculumFile,
  type LearningObjective,
  type Lesson,
  type Question,
  type Subject,
  type Topic,
} from "./schema";

/** A curriculum JSON file as read from disk, before validation. */
export interface RawCurriculumFile {
  /** Path relative to the curriculum root, using "/" separators. */
  path: string;
  /** Parsed JSON, or the parse error message. */
  content: unknown;
  parseError?: string;
}

export interface CurriculumIssue {
  path: string;
  message: string;
}

export interface CoverageGap {
  objectiveId: string;
  missing: ("approved lesson" | "approved question")[];
}

export interface CurriculumReport {
  errors: CurriculumIssue[];
  /** Objectives without verified lessons or questions. Reported, not failed. */
  coverageGaps: CoverageGap[];
  counts: Record<
    "subjects" | "topics" | "objectives" | "lessons" | "questions",
    number
  >;
  /** The content that passed schema validation. Use only without errors. */
  content: {
    subjects: Subject[];
    topics: Topic[];
    lessons: Lesson[];
    questions: Question[];
    /** Lesson ID -> its Markdown file, relative to the curriculum root. */
    lessonContentPaths: Record<string, string>;
  };
}

export interface ValidateOptions {
  /** Whether a file exists, relative to the curriculum root. */
  fileExists: (path: string) => boolean;
}

interface Located<T> {
  path: string;
  item: T;
}

const isVerified = (status: string) =>
  (verifiedStatuses as readonly string[]).includes(status);

function directoryOf(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? "" : path.slice(0, index + 1);
}

/** "ALG-003-Q001" -> "ALG-003" */
function objectivePrefix(id: string): string {
  return id.split("-").slice(0, 2).join("-");
}

export function validateCurriculum(
  files: readonly RawCurriculumFile[],
  { fileExists }: ValidateOptions,
): CurriculumReport {
  const errors: CurriculumIssue[] = [];
  const error = (path: string, message: string) =>
    errors.push({ path, message });

  // ---- 1. Schema validation per file ----
  const parsed: Located<CurriculumFile>[] = [];
  for (const file of files) {
    if (file.parseError) {
      error(file.path, `is not valid JSON: ${file.parseError}`);
      continue;
    }
    const result = curriculumFileSchema.safeParse(file.content);
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path.length > 0 ? issue.path.join(".") : "(file)";
        error(file.path, `${field} ${issue.message}`);
      }
      continue;
    }
    parsed.push({ path: file.path, item: result.data });
  }

  const subjects: Located<Subject>[] = [];
  const topics: Located<Topic>[] = [];
  const objectives: Located<LearningObjective & { topicId: string }>[] = [];
  const lessons: Located<Lesson>[] = [];
  const questions: Located<Question & { topicId: string }>[] = [];

  for (const { path, item } of parsed) {
    switch (item.kind) {
      case "subject":
        subjects.push({ path, item });
        break;
      case "topic":
        topics.push({ path, item });
        for (const objective of item.objectives) {
          objectives.push({ path, item: { ...objective, topicId: item.id } });
        }
        break;
      case "lesson":
        lessons.push({ path, item });
        break;
      case "question-bank":
        for (const question of item.questions) {
          questions.push({
            path,
            item: { ...question, topicId: item.topicId },
          });
        }
        break;
    }
  }

  // ---- 2. Unique, stable identifiers ----
  function indexById<T extends { id: string }>(
    label: string,
    entries: readonly Located<T>[],
  ): Map<string, Located<T>> {
    const index = new Map<string, Located<T>>();
    for (const entry of entries) {
      const existing = index.get(entry.item.id);
      if (existing) {
        error(
          entry.path,
          `${label} id "${entry.item.id}" is already used in ${existing.path}`,
        );
      } else {
        index.set(entry.item.id, entry);
      }
    }
    return index;
  }

  const subjectIndex = indexById("subject", subjects);
  const topicIndex = indexById("topic", topics);
  const objectiveIndex = indexById("objective", objectives);
  indexById("lesson", lessons);
  indexById("question", questions);

  // ---- 3. References ----
  for (const { path, item } of topics) {
    if (!subjectIndex.has(item.subjectId)) {
      error(
        path,
        `topic "${item.id}" references unknown subject "${item.subjectId}"`,
      );
    }
  }

  for (const { path, item } of objectives) {
    for (const prerequisiteId of item.prerequisiteIds) {
      if (prerequisiteId === item.id) {
        error(path, `objective "${item.id}" lists itself as a prerequisite`);
      } else if (!objectiveIndex.has(prerequisiteId)) {
        error(
          path,
          `objective "${item.id}" has unknown prerequisite "${prerequisiteId}"`,
        );
      }
    }
  }

  for (const { path, item } of lessons) {
    if (!item.objectiveIds.includes(objectivePrefix(item.id))) {
      error(
        path,
        `lesson id "${item.id}" must start with one of its objective ids`,
      );
    }
    for (const id of item.objectiveIds) {
      const objective = objectiveIndex.get(id)?.item;
      if (!objective) {
        error(path, `lesson "${item.id}" references unknown objective "${id}"`);
      } else if (isVerified(item.status) && !isVerified(objective.status)) {
        error(
          path,
          `lesson "${item.id}" is ${item.status} but objective "${id}" is ${objective.status}`,
        );
      }
    }
    const contentPath = `${directoryOf(path)}${item.contentFile}`;
    if (!fileExists(contentPath)) {
      error(
        path,
        `lesson "${item.id}" content file "${contentPath}" does not exist`,
      );
    }
  }

  for (const { path, item } of questions) {
    if (objectivePrefix(item.id) !== item.objectiveId) {
      error(
        path,
        `question id "${item.id}" must start with its objective id "${item.objectiveId}"`,
      );
    }
    if (!topicIndex.has(item.topicId)) {
      error(path, `question bank references unknown topic "${item.topicId}"`);
    }
    const objective = objectiveIndex.get(item.objectiveId)?.item;
    if (!objective) {
      error(
        path,
        `question "${item.id}" references unknown objective "${item.objectiveId}"`,
      );
    } else {
      if (objective.topicId !== item.topicId) {
        error(
          path,
          `question "${item.id}" objective "${item.objectiveId}" belongs to topic "${objective.topicId}", not "${item.topicId}"`,
        );
      }
      if (isVerified(item.status) && !isVerified(objective.status)) {
        error(
          path,
          `question "${item.id}" is ${item.status} but objective "${item.objectiveId}" is ${objective.status}`,
        );
      }
    }
  }

  // ---- 4. Prerequisite cycles ----
  const visiting = new Set<string>();
  const done = new Set<string>();
  const reported = new Set<string>();
  function visit(id: string, trail: string[]) {
    if (done.has(id)) return;
    if (visiting.has(id)) {
      const cycle = [...trail.slice(trail.indexOf(id)), id];
      const key = [...cycle].sort().join(",");
      if (!reported.has(key)) {
        reported.add(key);
        error(
          objectiveIndex.get(id)?.path ?? "",
          `prerequisite cycle: ${cycle.join(" -> ")}`,
        );
      }
      return;
    }
    visiting.add(id);
    for (const next of objectiveIndex.get(id)?.item.prerequisiteIds ?? []) {
      if (objectiveIndex.has(next)) visit(next, [...trail, id]);
    }
    visiting.delete(id);
    done.add(id);
  }
  for (const id of objectiveIndex.keys()) visit(id, []);

  // ---- 5. Coverage (CURRICULUM_STRATEGY.md section 7) ----
  const coverageGaps: CoverageGap[] = [];
  for (const { item: objective } of objectiveIndex.values()) {
    const missing: CoverageGap["missing"] = [];
    const hasLesson = lessons.some(
      ({ item }) =>
        isVerified(item.status) && item.objectiveIds.includes(objective.id),
    );
    const hasQuestion = questions.some(
      ({ item }) =>
        isVerified(item.status) && item.objectiveId === objective.id,
    );
    if (!hasLesson) missing.push("approved lesson");
    if (!hasQuestion) missing.push("approved question");
    if (missing.length > 0)
      coverageGaps.push({ objectiveId: objective.id, missing });
  }

  return {
    errors,
    coverageGaps,
    counts: {
      subjects: subjects.length,
      topics: topics.length,
      objectives: objectives.length,
      lessons: lessons.length,
      questions: questions.length,
    },
    content: {
      subjects: subjects.map(({ item }) => item),
      topics: topics.map(({ item }) => item),
      lessons: lessons.map(({ item }) => item),
      questions: parsed.flatMap(({ item }) =>
        item.kind === "question-bank" ? item.questions : [],
      ),
      lessonContentPaths: Object.fromEntries(
        lessons.map(({ path, item }) => [
          item.id,
          `${directoryOf(path)}${item.contentFile}`,
        ]),
      ),
    },
  };
}

/** Human-readable error list for test output and CI logs. */
export function formatCurriculumErrors(
  errors: readonly CurriculumIssue[],
): string {
  return errors.map((issue) => `${issue.path}: ${issue.message}`).join("\n");
}
