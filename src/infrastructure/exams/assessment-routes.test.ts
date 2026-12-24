// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryPracticeProgress } from "@/modules/assessment/in-memory-progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";
import {
  minutesAllowed,
  type AssessmentRepository,
} from "@/modules/exam-preparation/assessments";
import type { ExamScheduleRepository } from "@/modules/exam-preparation/exams";
import { createInMemoryAssessments } from "@/modules/exam-preparation/in-memory-assessments";
import { createInMemoryExamSchedules } from "@/modules/exam-preparation/in-memory-exams";
import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { InMemoryRateLimiter, rateLimits } from "@/modules/identity/rate-limit";

import { sessionCookieName } from "../auth/route-handlers";
import { createAssessmentRoutes } from "./assessment-routes";

const site = "https://learn.example";
let now = new Date("2026-12-13T10:00:00Z");

const question = (n: number): Question => ({
  id: `ALG-001-Q00${n}`,
  objectiveId: "ALG-001",
  difficulty: "core",
  prompt: `What is ${n}?`,
  answer: { type: "numeric", value: n, tolerance: 0 },
  explanation: `It is ${n}.`,
  hints: [],
  misconceptions: [],
  version: 1,
  status: "draft",
  origin: "human",
});
const questions = [1, 2, 3].map(question);

const catalog = {
  getTopic: async (subjectId: string, topicId: string) =>
    subjectId === "mathematics" && topicId === "algebra"
      ? {
          id: "algebra",
          subjectId,
          name: "Algebra",
          lessons: [{ id: "L1" }],
        }
      : null,
  getLessonQuestions: async () => questions,
  getQuestion: async (id: string) => questions.find((q) => q.id === id) ?? null,
} as unknown as CurriculumCatalog;

function request(
  method: string,
  path: string,
  body?: unknown,
  { cookie, origin = site }: { cookie?: string; origin?: string } = {},
) {
  const headers = new Headers({ origin });
  if (body !== undefined) headers.set("content-type", "application/json");
  if (cookie) headers.set("cookie", `${sessionCookieName}=${cookie}`);
  return new NextRequest(`${site}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const asStudent: { cookie: string; origin?: string } = {
  cookie: "session:student-1",
};
const asOtherStudent = { cookie: "session:student-2" };
const asParent = { cookie: "session:parent-1" };
const topicCheck = {
  kind: "topic_check",
  subjectId: "mathematics",
  topicId: "algebra",
};

describe("assessment routes", () => {
  let routes: ReturnType<typeof createAssessmentRoutes>;
  let assessments: AssessmentRepository;
  let exams: ExamScheduleRepository;
  let progress: ReturnType<typeof createInMemoryPracticeProgress>;

  beforeEach(() => {
    now = new Date("2026-12-13T10:00:00Z");
    const gateway = new InMemoryAuthGateway();
    for (const [uid, role] of [
      ["parent-1", "parent"],
      ["student-1", "student"],
      ["student-2", "student"],
    ] as const) {
      gateway.addAccount(uid, {
        role,
        signInProvider: role === "parent" ? "password" : "custom",
        authTime: now,
      });
    }
    assessments = createInMemoryAssessments();
    exams = createInMemoryExamSchedules();
    progress = createInMemoryPracticeProgress();
    const limiter = new InMemoryRateLimiter();
    routes = createAssessmentRoutes({
      rateLimiter: () => limiter,
      gateway: () => gateway,
      assessments: () => assessments,
      exams: () => exams,
      progress: () => progress,
      catalog: () => catalog,
      now: () => now,
    });
  });

  const start = (body: unknown = topicCheck, options = asStudent) =>
    routes.start(request("POST", "/api/v1/student/assessments", body, options));

  const answer = (
    id: string,
    questionId: string,
    text: string,
    options = asStudent,
  ) =>
    routes.answer(
      request(
        "PUT",
        `/api/v1/student/assessments/${id}/answers/${questionId}`,
        { response: { type: "text", text } },
        options,
      ),
      id,
      questionId,
    );

  const finish = (id: string, options = asStudent) =>
    routes.finish(
      request(
        "POST",
        `/api/v1/student/assessments/${id}/finish`,
        undefined,
        options,
      ),
      id,
    );

  const startedId = async () => {
    const response = await start();
    return ((await response.json()) as { assessment: { id: string } })
      .assessment.id;
  };

  it("starts a topic check for the signed-in student, then resumes it", async () => {
    const first = await start();
    expect(first.status).toBe(201);
    const body = (await first.json()) as {
      assessment: { id: string; kind: string };
      resumed: boolean;
    };
    expect(body).toMatchObject({
      assessment: { kind: "topic_check", topicIds: ["algebra"] },
      resumed: false,
    });
    expect(
      (await assessments.get("student-1", body.assessment.id))?.questions,
    ).toHaveLength(3);

    const again = await start();
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({
      assessment: { id: body.assessment.id },
      resumed: true,
    });
  });

  it("gives the extra time the parent set, never one from the request (ADR-018)", async () => {
    expect((await start({ ...topicCheck, extraTimePercent: 50 })).status).toBe(
      400,
    );
    await exams.setExtraTime("student-1", 50, now, now);
    await exams.setExtraTimeAgreed("student-1", 50, now, now);
    const stored = await assessments.get("student-1", await startedId());
    const minutes =
      ((stored?.endsAt.getTime() ?? 0) - (stored?.startedAt.getTime() ?? 0)) /
      60_000;
    // Three questions: 5 minutes, plus half again, rounded up.
    expect(minutes).toBe(minutesAllowed(3, 50));
    expect(minutes).toBe(8);
  });

  it("uses normal time until the student agrees too (ADR-025)", async () => {
    await exams.setExtraTime("student-1", 50, now, now);
    const stored = await assessments.get("student-1", await startedId());
    expect(
      ((stored?.endsAt.getTime() ?? 0) - (stored?.startedAt.getTime() ?? 0)) /
        60_000,
    ).toBe(minutesAllowed(3, 0));
  });

  it("starts a mock exam from the student's own upcoming exam", async () => {
    const exam = (studentId: string) =>
      exams.create({
        studentId,
        subjectId: "mathematics",
        topicIds: ["algebra"],
        date: "2027-01-20",
        name: null,
        createdBy: { role: "parent", uid: "parent-1" },
        createdAt: now,
        updatedAt: now,
      });
    const others = await exam("student-2");
    expect((await start({ kind: "mock_exam", examId: others.id })).status).toBe(
      404,
    );
    expect((await start({ kind: "mock_exam", examId: "../x" })).status).toBe(
      400,
    );

    const own = await exam("student-1");
    const response = await start({ kind: "mock_exam", examId: own.id });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      assessment: { kind: "mock_exam", topicIds: ["algebra"] },
    });
  });

  it("refuses bad input, unknown topics, parents and signed-out users", async () => {
    expect((await start({ ...topicCheck, studentId: "x" })).status).toBe(400);
    expect((await start({ ...topicCheck, topicId: "../x" })).status).toBe(400);
    expect((await start({ ...topicCheck, topicId: "geometry" })).status).toBe(
      404,
    );
    expect((await start(topicCheck, asParent)).status).toBe(403);
    expect((await start(topicCheck, { cookie: "" })).status).toBe(401);
    expect(
      (
        await start(topicCheck, {
          ...asStudent,
          origin: "https://evil.example",
        })
      ).status,
    ).toBe(403);
  });

  it("saves answers without revealing whether they are right", async () => {
    const id = await startedId();
    const saved = await answer(id, "ALG-001-Q001", "1");
    expect(saved.status).toBe(204);
    expect(await saved.text()).toBe("");
    expect((await answer(id, "ALG-001-Q002", "7")).status).toBe(204);

    const unreadable = await answer(id, "ALG-001-Q001", "one");
    expect(unreadable.status).toBe(400);
    expect(await unreadable.json()).toEqual({
      error: "invalid_answer",
      reason: "not_a_number",
      message: "Type a number, like 7, -3 or 2.5.",
    });
  });

  it("keeps each student to their own assessment", async () => {
    const id = await startedId();
    expect((await answer(id, "ALG-001-Q001", "1", asOtherStudent)).status).toBe(
      404,
    );
    expect((await answer(id, "ALG-009-Q001", "1")).status).toBe(404);
    expect((await finish(id, asOtherStudent)).status).toBe(404);
  });

  it("refuses answers once time is up", async () => {
    const id = await startedId();
    now = new Date(now.getTime() + 6 * 60_000);
    const late = await answer(id, "ALG-001-Q001", "1");
    expect(late.status).toBe(409);
    expect(await late.json()).toEqual({ error: "time_up" });
  });

  it("finishes, recording the answers as evidence without help", async () => {
    const id = await startedId();
    await answer(id, "ALG-001-Q001", "1");
    const finished = await finish(id);
    expect(finished.status).toBe(200);
    expect(await finished.json()).toEqual({ assessment: { id } });
    expect((await finish(id)).status).toBe(200);
    expect(progress.attempts).toMatchObject([
      {
        questionId: "ALG-001-Q001",
        result: "correct",
        support: "independent",
        assessmentId: id,
      },
    ]);
    expect((await answer(id, "ALG-001-Q002", "2")).status).toBe(409);
  });

  it("limits how many assessments one client starts", async () => {
    for (let i = 0; i < rateLimits.assessmentStarts.limit; i++) {
      await start({ ...topicCheck, topicId: "geometry" });
    }
    const limited = await start();
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });
});
