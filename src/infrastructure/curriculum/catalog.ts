import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

import { getServerEnv } from "@/infrastructure/config/server-env";
import {
  buildCatalog,
  listQuestions,
  staticCatalog,
  type CurriculumCatalog,
} from "@/modules/curriculum/catalog";
import {
  parseLessonMarkdown,
  type LessonBlock,
} from "@/modules/curriculum/lesson-markdown";
import {
  formatCurriculumErrors,
  validateCurriculum,
} from "@/modules/curriculum/validate";

import { curriculumFileExists, readCurriculumFiles } from "./file-source";

/** Authoring copy of the curriculum, shipped with the app (ADR-002). */
export const curriculumRoot = path.join(process.cwd(), "curriculum");

let catalog: CurriculumCatalog | undefined;

/**
 * The curriculum catalog, read from the Git copy until content is
 * imported into Firestore (M2). Invalid content is never served.
 */
export function getCurriculumCatalog(): CurriculumCatalog {
  if (catalog) return catalog;
  const report = validateCurriculum(readCurriculumFiles(curriculumRoot), {
    fileExists: curriculumFileExists(curriculumRoot),
  });
  if (report.errors.length > 0) {
    throw new Error(
      `Curriculum content is invalid:\n${formatCurriculumErrors(report.errors)}`,
    );
  }
  const options = {
    includeUnreviewed: getServerEnv().appEnv !== "production",
  };
  const subjects = buildCatalog(report.content, options);
  const bodies = new Map<string, readonly LessonBlock[]>();
  const problems: string[] = [];
  for (const topic of subjects.flatMap((subject) => subject.topics)) {
    for (const lesson of topic.lessons) {
      const file = report.content.lessonContentPaths[lesson.id] ?? "";
      const { blocks, issues } = parseLessonMarkdown(
        readFileSync(path.join(curriculumRoot, file), "utf8"),
      );
      problems.push(...issues.map((issue) => `${file}: ${issue}`));
      bodies.set(lesson.id, blocks);
    }
  }
  if (problems.length > 0) {
    throw new Error(`Lesson content is invalid:\n${problems.join("\n")}`);
  }
  catalog = staticCatalog(
    subjects,
    bodies,
    listQuestions(report.content.questions, options),
  );
  return catalog;
}
