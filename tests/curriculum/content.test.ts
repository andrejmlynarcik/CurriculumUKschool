// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  curriculumFileExists,
  readCurriculumFiles,
} from "@/infrastructure/curriculum/file-source";
import { buildCatalog } from "@/modules/curriculum/catalog";
import { parseLessonMarkdown } from "@/modules/curriculum/lesson-markdown";
import {
  formatCurriculumErrors,
  validateCurriculum,
} from "@/modules/curriculum/validate";

// Validates the real content in curriculum/ on every test run and in CI.
const root = path.resolve(__dirname, "../../curriculum");

describe("curriculum content", () => {
  it("passes schema and consistency validation", () => {
    const report = validateCurriculum(readCurriculumFiles(root), {
      fileExists: curriculumFileExists(root),
    });

    expect(
      report.errors,
      `Curriculum validation failed:\n${formatCurriculumErrors(report.errors)}`,
    ).toEqual([]);
  });

  it("gives students the algebra lessons in teaching order", () => {
    const report = validateCurriculum(readCurriculumFiles(root), {
      fileExists: curriculumFileExists(root),
    });
    const [maths] = buildCatalog(report.content, { includeUnreviewed: true });
    const algebra = maths?.topics.find((topic) => topic.id === "algebra");

    expect(maths?.id).toBe("mathematics");
    expect(algebra?.lessons.map((lesson) => lesson.id)).toEqual(
      [...(algebra?.lessons.map((lesson) => lesson.id) ?? [])].sort(),
    );
    expect(algebra?.lessons.length).toBe(report.counts.lessons);
  });

  it("writes every lesson in the supported Markdown subset", () => {
    const report = validateCurriculum(readCurriculumFiles(root), {
      fileExists: curriculumFileExists(root),
    });
    const files = Object.values(report.content.lessonContentPaths);
    const issues = files.flatMap((file) =>
      parseLessonMarkdown(
        readFileSync(path.join(root, file), "utf8"),
      ).issues.map((issue) => `${file}: ${issue}`),
    );

    expect(files).toHaveLength(report.counts.lessons);
    expect(issues).toEqual([]);
  });
});
