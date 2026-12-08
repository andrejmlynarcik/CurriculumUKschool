import { describe, expect, it } from "vitest";

import { buildCatalog, listQuestions, staticCatalog } from "./catalog";
import type { Lesson, Question, Subject, Topic } from "./schema";

const subject = (id: string, name: string): Subject => ({
  kind: "subject",
  id,
  name,
  keyStage: "KS3",
  yearGroup: 8,
});

const objective = (id: string) => ({
  id,
  statement: "A measurable learning outcome.",
  prerequisiteIds: [],
  version: 1,
  status: "draft" as const,
  origin: "human" as const,
});

const topic = (
  id: string,
  subjectId: string,
  order: number,
  objectiveIds: string[],
): Topic => ({
  kind: "topic",
  id,
  subjectId,
  name: `Topic ${id}`,
  order,
  objectives: objectiveIds.map(objective),
});

const lesson = (
  id: string,
  status: Lesson["status"],
  objectiveIds = [id.slice(0, 7)],
): Lesson => ({
  kind: "lesson",
  id,
  title: `Lesson ${id}`,
  objectiveIds,
  contentFile: "lesson.md",
  estimatedMinutes: 20,
  version: 1,
  status,
  origin: "human",
  ...(status === "approved" || status === "published"
    ? { review: { reviewedBy: "Reviewer", reviewedOn: "2026-12-04" } }
    : {}),
});

const content = {
  subjects: [subject("science", "Science"), subject("mathematics", "Maths")],
  topics: [
    topic("ratio", "mathematics", 2, ["RAT-001"]),
    topic("algebra", "mathematics", 1, ["ALG-001", "ALG-002"]),
    topic("cells", "science", 1, ["BIO-001"]),
  ],
  lessons: [
    lesson("ALG-002-L01", "approved"),
    lesson("ALG-001-L01", "draft"),
    lesson("ALG-001-L02", "retired"),
    lesson("RAT-001-L01", "published"),
    lesson("BIO-001-L01", "in_review"),
  ],
};

describe("buildCatalog", () => {
  it("orders subjects by name, topics by order and lessons by objective", () => {
    const catalog = buildCatalog(content, { includeUnreviewed: true });

    expect(catalog.map((s) => s.id)).toEqual(["mathematics", "science"]);
    expect(catalog[0]?.topics.map((t) => t.id)).toEqual(["algebra", "ratio"]);
    expect(catalog[0]?.topics[0]?.lessons.map((l) => l.id)).toEqual([
      "ALG-001-L01",
      "ALG-002-L01",
    ]);
  });

  it("marks unreviewed lessons and never shows retired ones", () => {
    const [maths] = buildCatalog(content, { includeUnreviewed: true });
    const lessons = maths?.topics[0]?.lessons ?? [];

    expect(lessons.map((l) => [l.id, l.unreviewed])).toEqual([
      ["ALG-001-L01", true],
      ["ALG-002-L01", false],
    ]);
  });

  it("shows only reviewed lessons when unreviewed content is not allowed", () => {
    const catalog = buildCatalog(content, { includeUnreviewed: false });

    // Science has only an in-review lesson, so it disappears entirely.
    expect(catalog.map((s) => s.id)).toEqual(["mathematics"]);
    expect(
      catalog[0]?.topics.flatMap((t) => t.lessons.map((l) => l.id)),
    ).toEqual(["ALG-002-L01", "RAT-001-L01"]);
  });
});

describe("staticCatalog", () => {
  const catalog = staticCatalog(
    buildCatalog(content, { includeUnreviewed: true }),
  );

  it("finds subjects and topics, and returns null for unknown ones", async () => {
    expect((await catalog.getSubject("mathematics"))?.name).toBe("Maths");
    expect((await catalog.getTopic("mathematics", "ratio"))?.name).toBe(
      "Topic ratio",
    );
    expect(await catalog.getSubject("history")).toBeNull();
    expect(await catalog.getTopic("science", "algebra")).toBeNull();
  });
});

describe("lesson details", () => {
  it("gives each lesson its objective statements and prerequisites", () => {
    const [maths] = buildCatalog(content, { includeUnreviewed: true });

    expect(maths?.topics[0]?.lessons[0]?.objectives).toEqual([
      {
        id: "ALG-001",
        statement: "A measurable learning outcome.",
        prerequisiteIds: [],
      },
    ]);
  });

  it("serves bodies only for lessons the catalog lists", async () => {
    const body = [{ type: "paragraph" as const, content: [] }];
    const bodies = new Map([
      ["ALG-001-L01", body],
      ["ALG-002-L01", body],
    ]);
    const withDrafts = staticCatalog(
      buildCatalog(content, { includeUnreviewed: true }),
      bodies,
    );
    const reviewedOnly = staticCatalog(
      buildCatalog(content, { includeUnreviewed: false }),
      bodies,
    );

    expect(await withDrafts.getLessonBody("ALG-001-L01")).toBe(body);
    // A draft lesson stays unreachable when drafts are hidden.
    expect(await reviewedOnly.getLessonBody("ALG-001-L01")).toBeNull();
    expect(await reviewedOnly.getLessonBody("ALG-002-L01")).toBe(body);
    expect(await withDrafts.getLessonBody("ALG-009-L01")).toBeNull();
  });
});

describe("practice questions", () => {
  const question = (
    id: string,
    difficulty: Question["difficulty"],
    status: Question["status"] = "draft",
  ): Question => ({
    id,
    objectiveId: id.slice(0, 7),
    difficulty,
    prompt: "Solve x + 1 = 2.",
    answer: { type: "equation_solution", variable: "x", value: 1 },
    explanation: "Subtract 1 from both sides.",
    hints: [],
    misconceptions: [],
    version: 1,
    status,
    origin: "human",
    ...(status === "approved" || status === "published"
      ? { review: { reviewedBy: "Reviewer", reviewedOn: "2026-12-04" } }
      : {}),
  });
  const questions = [
    question("ALG-001-Q002", "challenge"),
    question("ALG-001-Q001", "apply"),
    question("ALG-001-Q003", "core"),
    question("ALG-001-Q004", "core", "retired"),
    question("ALG-002-Q001", "core", "approved"),
    question("BIO-001-Q001", "core"),
  ];

  it("lists a lesson's questions from core to challenge", async () => {
    const catalog = staticCatalog(
      buildCatalog(content, { includeUnreviewed: true }),
      new Map(),
      listQuestions(questions, { includeUnreviewed: true }),
    );

    expect(
      (await catalog.getLessonQuestions("ALG-001-L01")).map((q) => q.id),
    ).toEqual(["ALG-001-Q003", "ALG-001-Q001", "ALG-001-Q002"]);
    expect(await catalog.getLessonQuestions("ALG-009-L01")).toEqual([]);
    expect((await catalog.getQuestion("ALG-001-Q001"))?.id).toBe(
      "ALG-001-Q001",
    );
    expect(await catalog.getQuestion("ALG-001-Q004")).toBeNull();
  });

  it("serves only reviewed questions of listed lessons when drafts are hidden", async () => {
    const options = { includeUnreviewed: false };
    const catalog = staticCatalog(
      buildCatalog(content, options),
      new Map(),
      listQuestions(questions, options),
    );

    expect(await catalog.getLessonQuestions("ALG-001-L01")).toEqual([]);
    expect(await catalog.getQuestion("ALG-001-Q001")).toBeNull();
    // The biology lesson is in review, so its question is unreachable.
    expect(await catalog.getQuestion("BIO-001-Q001")).toBeNull();
    expect((await catalog.getQuestion("ALG-002-Q001"))?.id).toBe(
      "ALG-002-Q001",
    );
  });
});
