// @vitest-environment node
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  curriculumFileExists,
  readCurriculumFiles,
} from "@/infrastructure/curriculum/file-source";
import { buildCatalog } from "@/modules/curriculum/catalog";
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
});
