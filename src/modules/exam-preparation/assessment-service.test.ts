import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryPracticeProgress } from "@/modules/assessment/in-memory-progress";
import type { CatalogTopic } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";

import {
  finishAssessment,
  getAssessment,
  saveAnswer,
  startMockExam,
  startTopicCheck,
  type AssessmentDeps,
} from "./assessment-service";
import { createInMemoryAssessments } from "./in-memory-assessments";
import { createInMemoryExamSchedules } from "./in-memory-exams";

/** Question `${objective}-Q${n}`: "What is n?", answer n. */
const question = (objectiveId: string, n: number): Question => ({
  id: `${objectiveId}-Q${n}`,
  objectiveId,
  difficulty: "core",
  prompt: `What is ${n}?`,
  answer: { type: "numeric", value: n, tolerance: 0 },
  explanation: `It is ${n}.`,
  hints: ["Count."],
  misconceptions: [],
  version: 2,
  status: "draft",
  origin: "human",
});

const lessonQuestions: Record<string, Question[]> = {
  L1: [1, 2, 3, 4, 5, 6].map((n) => question("ALG-001", n)),
  L2: [1, 2, 3, 4, 5, 6].map((n) => question("ALG-002", n)),
};

const topic: CatalogTopic = {
  id: "algebra",
  subjectId: "mathematics",
  name: "Algebra",
  lessons: ["L1", "L2"].map((id) => ({
    id,
    title: id,
    estimatedMinutes: 10,
    objectiveIds: [],
    objectives: [],
    unreviewed: true,
  })),
};

let clock: Date;
const minutesLater = (n: number) =>
  (clock = new Date(Date.parse("2026-12-13T10:00:00Z") + n * 60_000));

let deps: AssessmentDeps & {
  progress: ReturnType<typeof createInMemoryPracticeProgress>;
};

beforeEach(() => {
  minutesLater(0);
  deps = {
    assessments: createInMemoryAssessments(),
    progress: createInMemoryPracticeProgress(),
    catalog: {
      getTopic: async (subjectId, topicId) =>
        subjectId === "mathematics" && topicId === "algebra" ? topic : null,
      getLessonQuestions: async (id) => lessonQuestions[id] ?? [],
      getQuestion: async (id) =>
        Object.values(lessonQuestions)
          .flat()
          .find((q) => q.id === id) ?? null,
    },
    now: () => clock,
  };
});

const start = async (extra: 0 | 25 | 50 = 0) => {
  const started = await startTopicCheck(
    deps,
    "student-1",
    "mathematics",
    "algebra",
    extra,
  );
  if (!started.ok) throw new Error("not started");
  return started;
};

const answer = (id: string, questionId: string, text: string) =>
  saveAnswer(deps, "student-1", id, questionId, { type: "text", text });

describe("startTopicCheck", () => {
  it("chooses 10 questions across the objectives, with 15 minutes", async () => {
    const { assessment, resumed } = await start();
    expect(resumed).toBe(false);
    expect(assessment.questions).toHaveLength(10);
    expect(
      assessment.questions.filter((q) => q.objectiveId === "ALG-001"),
    ).toHaveLength(5);
    expect(assessment.questions[0]).toEqual({
      questionId: "ALG-001-Q1",
      questionVersion: 2,
      objectiveId: "ALG-001",
    });
    expect(assessment.startedAt).toEqual(clock);
    expect(assessment.endsAt).toEqual(minutesLater(15));
    expect(assessment).toMatchObject({
      kind: "topic_check",
      topicIds: ["algebra"],
      examId: null,
      finishedAt: null,
      results: {},
    });
  });

  it("gives extra time", async () => {
    const { assessment } = await start(50);
    expect(assessment.endsAt).toEqual(minutesLater(23));
  });

  it("returns the assessment in progress instead of starting another", async () => {
    const first = await start();
    minutesLater(5);
    const again = await start();
    expect(again).toMatchObject({ resumed: true });
    expect(again.assessment.id).toBe(first.assessment.id);
  });

  it("starts a new one once the last one's time is up, with unused questions first", async () => {
    const first = await start();
    minutesLater(16);
    const next = await start();
    expect(next.resumed).toBe(false);
    expect(next.assessment.id).not.toBe(first.assessment.id);
    expect(
      (await getAssessment(deps, "student-1", first.assessment.id))?.finishedAt,
    ).toEqual(first.assessment.endsAt);
    expect(next.assessment.questions.map((q) => q.questionId)).toContain(
      "ALG-001-Q6",
    );
  });

  it("refuses unknown topics", async () => {
    expect(
      await startTopicCheck(deps, "student-1", "mathematics", "geometry"),
    ).toEqual({ ok: false, error: "not_found" });
  });
});

describe("saveAnswer", () => {
  it("saves only the result, and lets the student change an answer", async () => {
    const { assessment } = await start();
    expect(await answer(assessment.id, "ALG-001-Q1", "7")).toEqual({
      ok: true,
    });
    minutesLater(2);
    expect(await answer(assessment.id, "ALG-001-Q1", "1")).toEqual({
      ok: true,
    });
    const stored = await getAssessment(deps, "student-1", assessment.id);
    expect(stored?.results).toEqual({
      "ALG-001-Q1": { result: "correct", answeredAt: minutesLater(2) },
    });
  });

  it("refuses unreadable answers without saving anything", async () => {
    const { assessment } = await start();
    expect(await answer(assessment.id, "ALG-001-Q1", "five")).toEqual({
      ok: false,
      error: "invalid_answer",
      reason: "not_a_number",
    });
    expect(
      (await getAssessment(deps, "student-1", assessment.id))?.results,
    ).toEqual({});
  });

  it("refuses questions not in the assessment, and other students", async () => {
    const { assessment } = await start();
    expect(await answer(assessment.id, "ALG-001-Q99", "1")).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(
      await saveAnswer(deps, "student-2", assessment.id, "ALG-001-Q1", {
        type: "text",
        text: "1",
      }),
    ).toEqual({ ok: false, error: "not_found" });
  });

  it("refuses answers after time is up, and finishes the assessment", async () => {
    const { assessment } = await start();
    await answer(assessment.id, "ALG-001-Q1", "1");
    minutesLater(15.4);
    expect(await answer(assessment.id, "ALG-001-Q2", "2")).toEqual({
      ok: true,
    });
    minutesLater(15.6);
    expect(await answer(assessment.id, "ALG-001-Q3", "3")).toEqual({
      ok: false,
      error: "time_up",
    });
    const stored = await getAssessment(deps, "student-1", assessment.id);
    expect(stored?.finishedAt).toEqual(assessment.endsAt);
    expect(Object.keys(stored?.results ?? {})).toEqual([
      "ALG-001-Q1",
      "ALG-001-Q2",
    ]);
  });
});

describe("finishAssessment", () => {
  it("records each answered question once, as evidence without help", async () => {
    const { assessment } = await start();
    // Help seen in earlier practice does not apply: the assessment had none.
    await deps.progress.recordHintsViewed(
      {
        studentId: "student-1",
        questionId: "ALG-001-Q1",
        objectiveId: "ALG-001",
      },
      1,
      clock,
    );
    minutesLater(1);
    await answer(assessment.id, "ALG-001-Q1", "1");
    minutesLater(2);
    await answer(assessment.id, "ALG-002-Q1", "9");

    minutesLater(3);
    const finished = await finishAssessment(deps, "student-1", assessment.id);
    expect(finished?.finishedAt).toEqual(clock);
    await finishAssessment(deps, "student-1", assessment.id);

    expect(deps.progress.attempts).toEqual([
      {
        studentId: "student-1",
        questionId: "ALG-001-Q1",
        questionVersion: 2,
        objectiveId: "ALG-001",
        result: "correct",
        support: "independent",
        assessmentId: assessment.id,
        at: minutesLater(1),
      },
      {
        studentId: "student-1",
        questionId: "ALG-002-Q1",
        questionVersion: 2,
        objectiveId: "ALG-002",
        result: "incorrect",
        support: "independent",
        assessmentId: assessment.id,
        at: minutesLater(2),
      },
    ]);
  });

  it("is only for the student's own assessment", async () => {
    const { assessment } = await start();
    expect(await finishAssessment(deps, "student-2", assessment.id)).toBeNull();
  });
});

describe("startMockExam", () => {
  const exam = (date: string, studentId = "student-1") => ({
    studentId,
    subjectId: "mathematics",
    topicIds: ["algebra"],
    date,
    name: "Spring test",
    createdBy: { role: "parent" as const, uid: "parent-1" },
    createdAt: clock,
    updatedAt: clock,
  });

  it("chooses up to 20 questions from the exam's topics, with 30 minutes", async () => {
    const exams = createInMemoryExamSchedules();
    const { id } = await exams.create(exam("2027-01-20"));
    const started = await startMockExam({ ...deps, exams }, "student-1", id);
    if (!started.ok) throw new Error("not started");
    expect(started.assessment).toMatchObject({
      kind: "mock_exam",
      subjectId: "mathematics",
      topicIds: ["algebra"],
      examId: id,
    });
    // The topic has 12 questions: all of them, under the limit of 20.
    expect(started.assessment.questions).toHaveLength(12);
    expect(started.assessment.endsAt).toEqual(minutesLater(18));
  });

  it("is only for the student's own exams, from today on", async () => {
    const exams = createInMemoryExamSchedules();
    const past = await exams.create(exam("2026-12-12"));
    const other = await exams.create(exam("2027-01-20", "student-2"));
    const today = await exams.create(exam("2026-12-13"));
    for (const id of [past.id, other.id, "nope"]) {
      expect(await startMockExam({ ...deps, exams }, "student-1", id)).toEqual({
        ok: false,
        error: "not_found",
      });
    }
    expect(
      (await startMockExam({ ...deps, exams }, "student-1", today.id)).ok,
    ).toBe(true);
  });
});
