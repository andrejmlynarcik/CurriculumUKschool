import { buildCatalog, staticCatalog } from "@/modules/curriculum/catalog";
import type { LessonBlock } from "@/modules/curriculum/lesson-markdown";
import type { Lesson, Question, Topic } from "@/modules/curriculum/schema";

/** A one-lesson catalog for AI tutor tests: no real curriculum needed. */
export const tutorTestQuestion: Question = {
  id: "ALG-004-Q001",
  objectiveId: "ALG-004",
  difficulty: "core",
  prompt: "Solve 3x + 5 = 20.",
  answer: { type: "equation_solution", variable: "x", value: 5 },
  explanation: "Subtract 5, then divide by 3: x = 5.",
  hints: ["Undo the + 5 first."],
  misconceptions: [],
  version: 1,
  status: "draft",
  origin: "human",
};

const topic: Topic = {
  kind: "topic",
  id: "algebra",
  subjectId: "mathematics",
  name: "Algebra",
  order: 1,
  objectives: [
    {
      id: "ALG-004",
      statement: "Solve two-step linear equations.",
      prerequisiteIds: [],
      version: 1,
      status: "draft",
      origin: "human",
    },
  ],
};

const lesson: Lesson = {
  kind: "lesson",
  id: "ALG-004-L01",
  title: "Two-step equations",
  objectiveIds: ["ALG-004"],
  contentFile: "two-step.md",
  estimatedMinutes: 20,
  version: 1,
  status: "draft",
  origin: "human",
};

export function tutorTestCatalog() {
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
      topics: [topic],
      lessons: [lesson],
    },
    { includeUnreviewed: true },
  );
  const body: LessonBlock[] = [
    {
      type: "heading",
      level: 2,
      content: [{ type: "text", text: "Undo each step" }],
    },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "To solve " },
        { type: "code", text: "2x + 3 = 11" },
        { type: "text", text: ", subtract 3, then divide by 2." },
      ],
    },
    {
      type: "list",
      ordered: true,
      items: [
        [{ type: "text", text: "Subtract 3: 2x = 8" }],
        [{ type: "text", text: "Divide by 2: x = 4" }],
      ],
    },
  ];
  return staticCatalog(subjects, new Map([[lesson.id, body]]), [
    tutorTestQuestion,
  ]);
}
