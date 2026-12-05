import {
  buildCatalog,
  listQuestions,
  staticCatalog,
  type CatalogOptions,
  type CurriculumCatalog,
} from "./catalog";
import { parseLessonMarkdown, type LessonBlock } from "./lesson-markdown";
import {
  formatCurriculumErrors,
  validateCurriculum,
  type CurriculumReport,
  type RawCurriculumFile,
} from "./validate";

export interface CurriculumSource {
  files: readonly RawCurriculumFile[];
  fileExists: (path: string) => boolean;
  /** A lesson body, by its path from `lessonContentPaths`. */
  readBody: (path: string) => string;
}

/**
 * Validates curriculum content and checks every lesson body.
 * @throws Error listing every problem: invalid content is never served.
 */
export function validatedContent(
  source: CurriculumSource,
): CurriculumReport["content"] {
  const report = validateCurriculum(source.files, {
    fileExists: source.fileExists,
  });
  if (report.errors.length > 0) {
    throw new Error(
      `Curriculum content is invalid:\n${formatCurriculumErrors(report.errors)}`,
    );
  }
  return report.content;
}

/** The catalog for validated content, with every listed lesson's body. */
export function catalogFromSource(
  source: CurriculumSource,
  options: CatalogOptions,
): CurriculumCatalog {
  const content = validatedContent(source);
  const subjects = buildCatalog(content, options);
  const bodies = new Map<string, readonly LessonBlock[]>();
  const problems: string[] = [];
  for (const topic of subjects.flatMap((subject) => subject.topics)) {
    for (const lesson of topic.lessons) {
      const file = content.lessonContentPaths[lesson.id] ?? "";
      const { blocks, issues } = parseLessonMarkdown(source.readBody(file));
      problems.push(...issues.map((issue) => `${file}: ${issue}`));
      bodies.set(lesson.id, blocks);
    }
  }
  if (problems.length > 0) {
    throw new Error(`Lesson content is invalid:\n${problems.join("\n")}`);
  }
  return staticCatalog(
    subjects,
    bodies,
    listQuestions(content.questions, options),
  );
}

/**
 * A catalog loaded on first use and reloaded after `ttlMs`, so a new
 * import reaches running servers. A failed load is not cached.
 */
export function refreshingCatalog(
  load: () => Promise<CurriculumCatalog>,
  ttlMs: number,
  now: () => number = Date.now,
): CurriculumCatalog {
  let loaded: { catalog: Promise<CurriculumCatalog>; at: number } | undefined;
  const current = () => {
    if (!loaded || now() - loaded.at >= ttlMs) {
      const catalog = load();
      const entry = { catalog, at: now() };
      loaded = entry;
      catalog.catch(() => {
        if (loaded === entry) loaded = undefined;
      });
    }
    return loaded.catalog;
  };
  return {
    listSubjects: async () => (await current()).listSubjects(),
    getSubject: async (id) => (await current()).getSubject(id),
    getTopic: async (subjectId, topicId) =>
      (await current()).getTopic(subjectId, topicId),
    getLessonBody: async (id) => (await current()).getLessonBody(id),
    getLessonQuestions: async (id) => (await current()).getLessonQuestions(id),
    getQuestion: async (id) => (await current()).getQuestion(id),
  };
}
