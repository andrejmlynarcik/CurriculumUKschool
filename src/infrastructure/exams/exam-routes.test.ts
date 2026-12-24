// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import { createInMemoryExamSchedules } from "@/modules/exam-preparation/in-memory-exams";
import type { ExamScheduleRepository } from "@/modules/exam-preparation/exams";
import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { InMemoryRateLimiter, rateLimits } from "@/modules/identity/rate-limit";

import { sessionCookieName } from "../auth/route-handlers";
import { createExamRoutes } from "./exam-routes";

const site = "https://learn.example";
const now = new Date("2026-12-12T10:00:00Z");

const catalog = {
  listSubjects: async () => [
    {
      id: "mathematics",
      name: "Mathematics",
      topics: [
        {
          id: "algebra",
          subjectId: "mathematics",
          name: "Algebra",
          lessons: [],
        },
        {
          id: "sequences",
          subjectId: "mathematics",
          name: "Sequences",
          lessons: [],
        },
      ],
    },
  ],
} as unknown as CurriculumCatalog;

const exam = {
  subjectId: "mathematics",
  topicIds: ["algebra"],
  date: "2027-01-20",
  name: "Spring test",
};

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

const asParent: { cookie: string; origin?: string } = {
  cookie: "session:parent-1",
};
const asOtherParent = { cookie: "session:parent-2" };
const asStudent = { cookie: "session:student-1" };

describe("exam routes", () => {
  let routes: ReturnType<typeof createExamRoutes>;
  let exams: ExamScheduleRepository;
  let limiter: InMemoryRateLimiter;

  beforeEach(() => {
    const gateway = new InMemoryAuthGateway();
    for (const [uid, role] of [
      ["parent-1", "parent"],
      ["parent-2", "parent"],
      ["student-1", "student"],
    ] as const) {
      gateway.addAccount(uid, {
        role,
        signInProvider: role === "parent" ? "password" : "custom",
        authTime: now,
      });
    }
    exams = createInMemoryExamSchedules();
    limiter = new InMemoryRateLimiter();
    routes = createExamRoutes({
      rateLimiter: () => limiter,
      gateway: () => gateway,
      links: () => ({
        isLinked: async (parentUid, studentId) =>
          parentUid === "parent-1" && studentId === "student-1",
        listForParent: async () => [],
      }),
      exams: () => exams,
      catalog: () => catalog,
      now: () => now,
    });
  });

  const parentAdd = (
    body: unknown,
    options = asParent,
    studentId = "student-1",
  ) =>
    routes.parentAdd(
      request(
        "POST",
        `/api/v1/parent/students/${studentId}/exams`,
        body,
        options,
      ),
      studentId,
    );

  it("lets a linked parent add an exam", async () => {
    const response = await parentAdd(exam);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      exam: { ...exam, addedBy: "parent" },
    });
    expect(await exams.listForStudent("student-1")).toHaveLength(1);
  });

  it("explains why an exam was refused", async () => {
    const response = await parentAdd({ ...exam, date: "2026-12-01" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "invalid_input",
      problem: "date_in_past",
      message: "Choose today or a later date.",
    });
  });

  it("answers 404 for a student the parent is not linked to", async () => {
    expect((await parentAdd(exam, asOtherParent)).status).toBe(404);
    expect((await parentAdd(exam, asParent, "student-9")).status).toBe(404);
    expect(await exams.listForStudent("student-1")).toEqual([]);
  });

  it("refuses signed-out, wrong-role and cross-site requests", async () => {
    expect((await parentAdd(exam, { cookie: "" })).status).toBe(401);
    expect((await parentAdd(exam, asStudent)).status).toBe(403);
    expect(
      (await parentAdd(exam, { ...asParent, origin: "https://evil.example" }))
        .status,
    ).toBe(403);
  });

  it("lets the parent change and remove an exam, but not through another student", async () => {
    const created = await (await parentAdd(exam)).json();
    const id = created.exam.id as string;
    const path = `/api/v1/parent/students/student-1/exams/${id}`;

    const changed = await routes.parentChange(
      request("PATCH", path, { ...exam, name: "Mocks" }, asParent),
      "student-1",
      id,
    );
    expect(changed.status).toBe(200);
    expect((await changed.json()).exam.name).toBe("Mocks");

    const wrongStudent = await routes.parentRemove(
      request("DELETE", path, undefined, asOtherParent),
      "student-1",
      id,
    );
    expect(wrongStudent.status).toBe(404);

    const removed = await routes.parentRemove(
      request("DELETE", path, undefined, asParent),
      "student-1",
      id,
    );
    expect(removed.status).toBe(204);
  });

  it("lets only the parent turn student editing on, and then the student may add", async () => {
    const studentAdd = () =>
      routes.studentAdd(
        request("POST", "/api/v1/student/exams", exam, asStudent),
      );
    expect((await studentAdd()).status).toBe(403);

    const settingsPath = "/api/v1/parent/students/student-1/exam-settings";
    const byStudent = await routes.parentSettings(
      request("PUT", settingsPath, { studentMayEdit: true }, asStudent),
      "student-1",
    );
    expect(byStudent.status).toBe(403);
    const invalid = await routes.parentSettings(
      request("PUT", settingsPath, { studentMayEdit: "yes" }, asParent),
      "student-1",
    );
    expect(invalid.status).toBe(400);
    const turnedOn = await routes.parentSettings(
      request("PUT", settingsPath, { studentMayEdit: true }, asParent),
      "student-1",
    );
    expect(await turnedOn.json()).toEqual({
      studentMayEdit: true,
      extraTimePercent: 0,
      extraTimeConsentAt: null,
    });

    const added = await studentAdd();
    expect(added.status).toBe(201);
    expect((await added.json()).exam.addedBy).toBe("student");
  });

  it("lets only the parent set extra time, keeping student editing (ADR-018)", async () => {
    const settingsPath = "/api/v1/parent/students/student-1/exam-settings";
    const put = (body: unknown, as = asParent) =>
      routes.parentSettings(
        request("PUT", settingsPath, body, as),
        "student-1",
      );
    expect((await put({ extraTimePercent: 25 }, asStudent)).status).toBe(403);
    expect((await put({ extraTimePercent: 30 })).status).toBe(400);
    expect((await put({})).status).toBe(400);
    expect((await put({ extraTimePercent: 25, other: 1 })).status).toBe(400);

    expect((await put({ extraTimePercent: 25, consent: false })).status).toBe(
      400,
    );

    await put({ studentMayEdit: true });
    // Without consent nothing changes, not even the other setting.
    const refused = await put({ studentMayEdit: false, extraTimePercent: 50 });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ error: "consent_required" });
    const set = await put({ extraTimePercent: 50, consent: true });
    expect(await set.json()).toEqual({
      studentMayEdit: true,
      extraTimePercent: 50,
      extraTimeConsentAt: expect.any(String),
    });
    const both = await put({ studentMayEdit: false, extraTimePercent: 0 });
    expect(await both.json()).toEqual({
      studentMayEdit: false,
      extraTimePercent: 0,
      extraTimeConsentAt: null,
    });
  });

  it("lets only the student agree, to the amount they were shown (ADR-025)", async () => {
    const answer = (body: unknown, as = asStudent) =>
      routes.studentExtraTime(
        request("PUT", "/api/v1/student/extra-time", body, as),
      );
    const yes = { agreed: true, extraTimePercent: 25 };
    expect((await answer(yes)).status).toBe(409);
    await routes.parentSettings(
      request(
        "PUT",
        "/api/v1/parent/students/student-1/exam-settings",
        { extraTimePercent: 25, consent: true },
        asParent,
      ),
      "student-1",
    );
    expect((await answer(yes, asParent)).status).toBe(403);
    expect((await answer({ ...yes, extraTimePercent: 50 })).status).toBe(409);
    expect((await answer({ agreed: true })).status).toBe(400);
    expect(await (await answer(yes)).json()).toEqual({ agreed: true });
    expect(await (await answer({ ...yes, agreed: false })).json()).toEqual({
      agreed: false,
    });
  });

  it("never lets a student change the parent's exam", async () => {
    await routes.parentSettings(
      request(
        "PUT",
        "/api/v1/parent/students/student-1/exam-settings",
        { studentMayEdit: true },
        asParent,
      ),
      "student-1",
    );
    const id = (await (await parentAdd(exam)).json()).exam.id as string;
    const response = await routes.studentRemove(
      request("DELETE", `/api/v1/student/exams/${id}`, undefined, asStudent),
      id,
    );
    expect(response.status).toBe(403);
  });

  it("limits how many changes one client makes", async () => {
    for (let i = 0; i < rateLimits.examChanges.limit; i++) {
      await routes.parentRemove(
        request(
          "DELETE",
          "/api/v1/parent/students/student-1/exams/x",
          undefined,
          asParent,
        ),
        "student-1",
        "x",
      );
    }
    const limited = await parentAdd(exam);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });
});
