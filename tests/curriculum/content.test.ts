// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  curriculumFileExists,
  readCurriculumFiles,
} from "@/infrastructure/curriculum/file-source";
import { describeAnswer, markAnswer } from "@/modules/assessment/marking";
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

  it("gives students every lesson, by topic, in teaching order", () => {
    const report = validateCurriculum(readCurriculumFiles(root), {
      fileExists: curriculumFileExists(root),
    });
    const maths = buildCatalog(report.content, {
      includeUnreviewed: true,
    }).find((subject) => subject.id === "mathematics");

    expect(maths?.id).toBe("mathematics");
    expect(maths?.topics[0]?.id).toBe("algebra");
    for (const topic of maths?.topics ?? []) {
      const ids = topic.lessons.map((lesson) => lesson.id);
      expect(ids).toEqual([...ids].sort());
    }
    const mathsObjectives = new Set(
      report.content.topics
        .filter((topic) => topic.subjectId === "mathematics")
        .flatMap((topic) => topic.objectives.map((objective) => objective.id)),
    );
    const mathsLessons = report.content.lessons.filter((lesson) =>
      lesson.objectiveIds.some((id) => mathsObjectives.has(id)),
    ).length;
    expect(
      maths?.topics.reduce((sum, topic) => sum + topic.lessons.length, 0),
    ).toBe(mathsLessons);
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

  it("marks each question's own answer as correct, typed as shown", () => {
    const report = validateCurriculum(readCurriculumFiles(root), {
      fileExists: curriculumFileExists(root),
    });
    const wrong = report.content.questions
      .filter(({ answer }) => answer.type !== "multiple_choice")
      .filter(
        ({ answer }) =>
          markAnswer(answer, { type: "text", text: describeAnswer(answer) })
            .status !== "correct",
      )
      .map((question) => question.id);

    expect(report.content.questions.length).toBe(report.counts.questions);
    expect(wrong).toEqual([]);
  });
});
