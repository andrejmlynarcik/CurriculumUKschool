// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryPracticeProgress } from "@/modules/assessment/in-memory-progress";
import { buildCatalog, staticCatalog } from "@/modules/curriculum/catalog";
import type { Lesson, Question, Topic } from "@/modules/curriculum/schema";
import { createInMemoryAssessments } from "@/modules/exam-preparation/in-memory-assessments";
import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { InMemoryRateLimiter, rateLimits } from "@/modules/identity/rate-limit";

import { sessionCookieName } from "../auth/route-handlers";
import { createPracticeRoutes } from "./practice-routes";

const site = "https://learn.example";
const now = new Date("2026-12-04T12:00:00Z");

const topic: Topic = {
  kind: "topic",
  id: "algebra",
  subjectId: "mathematics",
  name: "Algebra",
  order: 1,
  objectives: ["ALG-004", "ALG-005"].map((id) => ({
    id,
    statement: "A measurable learning outcome.",
    prerequisiteIds: [],
    version: 1,
    status: "draft" as const,
    origin: "human" as const,
  })),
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

const question = (id: string, objectiveId: string): Question => ({
  id,
  objectiveId,
  difficulty: "core",
  prompt: "Solve 3x + 5 = 20.",
  answer: { type: "equation_solution", variable: "x", value: 5 },
  explanation: "Subtract 5, then divide by 3: x = 5.",
  hints: ["Undo the + 5 first."],
  misconceptions: [],
  version: 1,
  status: "draft",
  origin: "human",
});

function request(
  path: string,
  body: unknown,
  { cookie, origin = site }: { cookie?: string; origin?: string } = {},
) {
  const headers = new Headers({ "content-type": "application/json", origin });
  if (cookie) headers.set("cookie", `${sessionCookieName}=${cookie}`);
  return new NextRequest(`${site}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("practice routes", () => {
  let routes: ReturnType<typeof createPracticeRoutes>;
  let progress: ReturnType<typeof createInMemoryPracticeProgress>;
  let assessments: ReturnType<typeof createInMemoryAssessments>;
  let time: Date;

  beforeEach(() => {
    const gateway = new InMemoryAuthGateway();
    gateway.addAccount("student-1", {
      role: "student",
      signInProvider: "custom",
      authTime: now,
    });
    gateway.addAccount("parent-1", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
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
    const catalog = staticCatalog(subjects, new Map(), [
      question("ALG-004-Q001", "ALG-004"),
      // No lesson covers ALG-005 yet, so its questions are not served.
      question("ALG-005-Q001", "ALG-005"),
    ]);
    progress = createInMemoryPracticeProgress();
    assessments = createInMemoryAssessments();
    time = now;
    const limiter = new InMemoryRateLimiter();
    routes = createPracticeRoutes({
      rateLimiter: () => limiter,
      clientKeySecret: "test",
      assessments: () => assessments,
      gateway: () => gateway,
      catalog: () => catalog,
      progress: () => progress,
      now: () => time,
    });
  });

  const attempt = (
    body: unknown,
    { cookie = "session:student-1", id = "ALG-004-Q001", origin = site } = {},
  ) =>
    routes.attempt(
      request(`/api/v1/practice/questions/${id}/attempts`, body, {
        cookie,
        origin,
      }),
      id,
    );

  const answer = (text: string) => ({ response: { type: "text", text } });

  const hint = (
    body: unknown,
    { cookie = "session:student-1", id = "ALG-004-Q001" } = {},
  ) =>
    routes.hint(
      request(`/api/v1/practice/questions/${id}/hints`, body, { cookie }),
      id,
    );

  it("marks a correct answer and only then gives the explanation", async () => {
    const response = await attempt(answer("x = 5"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      result: "correct",
      support: "independent",
      explanation: "Subtract 5, then divide by 3: x = 5.",
    });
  });

  it("does not reveal the answer when the attempt is wrong", async () => {
    const response = await attempt(answer("15"));

    expect(await response.json()).toEqual({
      result: "incorrect",
      support: "independent",
    });
  });

  it("gives a hint on request and counts later answers as with hints", async () => {
    const response = await hint({ index: 0 });

    expect(await response.json()).toEqual({ hint: "Undo the + 5 first." });
    expect(await progress.get("student-1", "ALG-004-Q001")).toMatchObject({
      hintsViewed: 1,
      attempts: 0,
    });
    expect(await (await attempt(answer("5"))).json()).toMatchObject({
      support: "with_hints",
    });
    // Seen once, a hint keeps counting for the question.
    expect(await (await attempt(answer("5"))).json()).toMatchObject({
      support: "with_hints",
    });
  });

  it("does not let the browser claim less help than the server gave", async () => {
    await hint({ index: 0 });
    const response = await attempt({
      ...answer("5"),
      hintsUsed: 0,
      sawWorkedExample: false,
    });
    expect(response.status).toBe(400);
    expect(progress.attempts).toEqual([]);
  });

  it("refuses hints the question does not have, and records nothing", async () => {
    expect((await hint({ index: 1 })).status).toBe(404);
    expect((await hint({ index: -1 })).status).toBe(400);
    expect((await hint({})).status).toBe(400);
    expect((await hint({ index: 0 }, { cookie: "" })).status).toBe(401);
    expect(
      (await hint({ index: 0 }, { cookie: "session:parent-1" })).status,
    ).toBe(403);
    expect((await hint({ index: 0 }, { id: "ALG-005-Q001" })).status).toBe(404);
    expect(await progress.listForStudent("student-1")).toEqual([]);
  });

  it("records marked answers, with the question's version, for the signed-in student", async () => {
    await attempt(answer("15"));
    await hint({ index: 0 });
    await attempt(answer("x = 5"));
    await attempt(answer("five"));

    expect(progress.attempts).toEqual([
      {
        studentId: "student-1",
        questionId: "ALG-004-Q001",
        questionVersion: 1,
        objectiveId: "ALG-004",
        result: "incorrect",
        support: "independent",
        at: now,
      },
      {
        studentId: "student-1",
        questionId: "ALG-004-Q001",
        questionVersion: 1,
        objectiveId: "ALG-004",
        result: "correct",
        support: "with_hints",
        at: now,
      },
    ]);
    expect(await progress.get("student-1", "ALG-004-Q001")).toMatchObject({
      attempts: 2,
      bestCorrectSupport: "with_hints",
    });
  });

  it("counts answers after viewing the solution as assisted", async () => {
    await routes.solution(
      request(
        "/api/v1/practice/questions/ALG-004-Q001/solution",
        {},
        { cookie: "session:student-1" },
      ),
      "ALG-004-Q001",
    );

    expect(await (await attempt(answer("x = 5"))).json()).toMatchObject({
      result: "correct",
      support: "after_worked_example",
    });
    expect(await progress.get("student-1", "ALG-004-Q001")).toMatchObject({
      solutionViewed: true,
      bestCorrectSupport: "after_worked_example",
    });
  });

  it("asks again for unreadable answers", async () => {
    expect(await (await attempt(answer("five"))).json()).toEqual({
      result: "invalid",
      reason: "not_a_number",
    });
  });

  it("rejects malformed requests", async () => {
    const response = await attempt({ ...answer("5"), studentId: "student-2" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_input" });
  });

  it("gives the worked solution on request", async () => {
    const response = await routes.solution(
      request(
        "/api/v1/practice/questions/ALG-004-Q001/solution",
        {},
        {
          cookie: "session:student-1",
        },
      ),
      "ALG-004-Q001",
    );

    expect(await response.json()).toEqual({
      answer: "x = 5",
      explanation: "Subtract 5, then divide by 3: x = 5.",
    });
  });

  it("records nothing for refused requests", async () => {
    await attempt(answer("5"), { cookie: "session:parent-1" });
    await attempt(answer("5"), { id: "ALG-005-Q001" });
    expect(progress.attempts).toEqual([]);
  });

  it("is for signed-in students only", async () => {
    expect((await attempt(answer("5"), { cookie: "" })).status).toBe(401);
    expect(
      (await attempt(answer("5"), { cookie: "session:parent-1" })).status,
    ).toBe(403);
    expect(
      (await attempt(answer("5"), { origin: "https://evil.example" })).status,
    ).toBe(403);
  });

  it("does not find questions outside the student's lessons", async () => {
    for (const id of ["ALG-005-Q001", "ALG-999-Q001"]) {
      const response = await attempt(answer("5"), { id });
      expect(response.status).toBe(404);
    }
  });

  it("gives no help with a running timed check's questions (ADR-018)", async () => {
    const id = "ALG-004-Q001";
    const start = (questionId: string, studentId: string) =>
      assessments.create({
        studentId,
        kind: "topic_check",
        subjectId: "mathematics",
        topicIds: ["algebra"],
        examId: null,
        questions: [{ questionId, questionVersion: 1, objectiveId: "ALG-004" }],
        startedAt: now,
        endsAt: new Date(now.getTime() + 15 * 60_000),
        finishedAt: null,
        results: {},
      });
    const send = (name: "attempt" | "hint" | "solution", body: unknown) =>
      routes[name](
        request("/api/v1/practice", body, { cookie: "session:student-1" }),
        id,
      );

    // Someone else's check with this question changes nothing.
    await start(id, "student-2");
    expect((await send("hint", { index: 0 })).status).toBe(200);

    const { id: checkId } = await start(id, "student-1");
    const before = await progress.get("student-1", id);
    for (const response of [
      await send("attempt", answer("5")),
      await send("hint", { index: 0 }),
      await send("solution", {}),
    ]) {
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: "assessment_in_progress",
      });
    }
    expect(await progress.get("student-1", id)).toEqual(before);

    // A check left open does not block practice once its time is up.
    time = new Date(now.getTime() + 16 * 60_000);
    expect((await send("solution", {})).status).toBe(200);
    time = now;
    await assessments.finish("student-1", checkId, now);
    expect((await send("solution", {})).status).toBe(200);

    // Other questions stay available during a check.
    await start("ALG-004-Q002", "student-1");
    expect((await send("solution", {})).status).toBe(200);
  });

  it("limits how many requests one client can send", async () => {
    for (let i = 0; i < rateLimits.practice.limit; i++) {
      await attempt(answer("6"));
    }
    const refused = await attempt(answer("5"));
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe("3600");
  });
});
