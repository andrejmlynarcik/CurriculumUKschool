import { describe, expect, it } from "vitest";

import { createInMemoryPracticeProgress } from "@/modules/assessment/in-memory-progress";
import { buildCatalog, staticCatalog } from "@/modules/curriculum/catalog";
import type { Lesson, Question } from "@/modules/curriculum/schema";

import { loadProgressOverview } from "./progress-overview";

const versioned = {
  version: 1,
  status: "draft" as const,
  origin: "human" as const,
};

const lesson = (id: string, objectiveId: string): Lesson => ({
  kind: "lesson",
  id,
  title: `Lesson ${id}`,
  objectiveIds: [objectiveId],
  contentFile: `${id}.md`,
  estimatedMinutes: 20,
  ...versioned,
});

const question = (id: string, objectiveId: string): Question => ({
  id,
  objectiveId,
  difficulty: "core",
  prompt: "Solve x + 1 = 2.",
  answer: { type: "equation_solution", variable: "x", value: 1 },
  explanation: "Subtract 1.",
  hints: [],
  misconceptions: [],
  ...versioned,
});

function catalog() {
  const subjects = buildCatalog(
    {
      subjects: [
        {
          kind: "subject",
          id: "mathematics",
          name: "Mathematics",
          keyStage: "KS3",
          yearGroup: 8,
        },
      ],
      topics: [
        {
          kind: "topic",
          id: "algebra",
          subjectId: "mathematics",
          name: "Algebra",
          order: 1,
          objectives: ["ALG-001", "ALG-002"].map((id) => ({
            id,
            statement: "An outcome.",
            prerequisiteIds: [],
            ...versioned,
          })),
        },
      ],
      lessons: [
        lesson("ALG-001-L01", "ALG-001"),
        lesson("ALG-002-L01", "ALG-002"),
      ],
    },
    { includeUnreviewed: true },
  );
  return staticCatalog(subjects, new Map(), [
    question("ALG-001-Q001", "ALG-001"),
    question("ALG-001-Q002", "ALG-001"),
  ]);
}

describe("loadProgressOverview", () => {
  it("summarises each lesson with questions for that student only", async () => {
    const progress = createInMemoryPracticeProgress();
    const at = new Date("2026-12-05T10:00:00Z");
    const base = {
      questionVersion: 1,
      objectiveId: "ALG-001",
      result: "correct" as const,
      support: "independent" as const,
      at,
    };
    await progress.recordAttempt({
      ...base,
      studentId: "student-1",
      questionId: "ALG-001-Q001",
    });
    await progress.recordAttempt({
      ...base,
      studentId: "student-2",
      questionId: "ALG-001-Q002",
    });

    expect(
      await loadProgressOverview("student-1", { catalog: catalog(), progress }),
    ).toEqual([
      {
        subjectId: "mathematics",
        subjectName: "Mathematics",
        topicId: "algebra",
        topicName: "Algebra",
        lessonId: "ALG-001-L01",
        lessonTitle: "Lesson ALG-001-L01",
        progress: {
          questionCount: 2,
          correct: 1,
          independent: 1,
          lastPractisedAt: at,
        },
      },
    ]);
  });
});
