import { tutorAllowed } from "@/modules/ai-tutor/settings";
// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryAiTutorSettings } from "@/modules/ai-tutor/in-memory-settings";
import { createInMemoryAiUsage } from "@/modules/ai-tutor/in-memory-usage";
import { createInMemoryPracticeProgress } from "@/modules/assessment/in-memory-progress";
import { createInMemoryAssessments } from "@/modules/exam-preparation/in-memory-assessments";
import type { AiTutorSettingsRepository } from "@/modules/ai-tutor/settings";
import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { InMemoryRateLimiter, rateLimits } from "@/modules/identity/rate-limit";

import { sessionCookieName } from "../auth/route-handlers";
import { tutorTestCatalog } from "../../../tests/fixtures/ai-tutor-catalog";
import { createAiTutorRoutes } from "./tutor-routes";

const site = "https://learn.example";
const now = new Date("2026-12-15T09:00:00Z");
const path = "/api/v1/parent/students/student-1/ai-tutor";

function put(body: unknown, cookie?: string, origin = site) {
  const headers = new Headers({ origin, "content-type": "application/json" });
  if (cookie) headers.set("cookie", `${sessionCookieName}=${cookie}`);
  return new NextRequest(`${site}${path}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
}

describe("AI tutor routes (ADR-019)", () => {
  let routes: ReturnType<typeof createAiTutorRoutes>;
  let settings: AiTutorSettingsRepository;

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
    settings = createInMemoryAiTutorSettings();
    const progress = createInMemoryPracticeProgress();
    const assessments = createInMemoryAssessments();
    const usage = createInMemoryAiUsage();
    const limiter = new InMemoryRateLimiter();
    routes = createAiTutorRoutes({
      rateLimiter: () => limiter,
      gateway: () => gateway,
      links: () => ({
        isLinked: async (parentUid, studentId) =>
          parentUid === "parent-1" && studentId === "student-1",
        listForParent: async () => [],
      }),
      settings: () => settings,
      catalog: tutorTestCatalog,
      progress: () => progress,
      assessments: () => assessments,
      usage: () => usage,
      available: () => true,
      ask: async (_messages, parse) => {
        // One canned reply per feature; the parser picks the one it reads.
        const value =
          parse(
            JSON.stringify({
              why: "Take away 5 first, then divide by 3.",
              tip: "Undo in reverse.",
            }),
          ) ??
          parse(
            JSON.stringify({
              explanation: "Undo the last step first.",
              example: "x + 2 = 5, so x = 3.",
            }),
          );
        return value
          ? { ok: true, value, provider: "fake", model: "m", tried: [] }
          : { ok: false, tried: [] };
      },
      now: () => now,
    });
  });

  it("lets a linked parent turn the tutor on and off", async () => {
    const on = await routes.parentSwitch(
      put({ tutorOn: true }, "session:parent-1"),
      "student-1",
    );
    expect(on.status).toBe(200);
    expect(await on.json()).toEqual({ tutorOn: true });
    expect(await settings.get("student-1")).toEqual({
      tutorOn: true,
      studentAgreedAt: null,
      updatedAt: now,
    });

    const off = await routes.parentSwitch(
      put({ tutorOn: false }, "session:parent-1"),
      "student-1",
    );
    expect(await off.json()).toEqual({ tutorOn: false });
  });

  it("needs the student's own agreement too, which they can end (ADR-025)", async () => {
    const answer = (agreed: unknown, cookie?: string) =>
      routes.studentAgreement(put({ agreed }, cookie));
    const why = () =>
      settings.get("student-1").then((current) => tutorAllowed(current));

    // Not before the parent turns it on.
    expect((await answer(true, "session:student-1")).status).toBe(409);
    await settings.setTutorOn("student-1", true, now);
    expect(await why()).toBe(false);

    expect((await answer(true)).status).toBe(401);
    expect((await answer(true, "session:parent-1")).status).toBe(403);
    expect((await answer("yes", "session:student-1")).status).toBe(400);
    expect(await why()).toBe(false);

    const yes = await answer(true, "session:student-1");
    expect(await yes.json()).toEqual({ agreed: true });
    expect(await why()).toBe(true);

    const stop = await answer(false, "session:student-1");
    expect(await stop.json()).toEqual({ agreed: false });
    expect(await why()).toBe(false);
  });

  it("refuses everyone else, and leaves the tutor off", async () => {
    const cases: [string | undefined, number][] = [
      [undefined, 401],
      ["session:student-1", 403],
      ["session:parent-2", 404],
    ];
    for (const [cookie, status] of cases) {
      const response = await routes.parentSwitch(
        put({ tutorOn: true }, cookie),
        "student-1",
      );
      expect(response.status).toBe(status);
    }
    expect((await settings.get("student-1")).tutorOn).toBe(false);
  });

  it("rejects bad input and other sites", async () => {
    for (const body of [{}, { tutorOn: "yes" }, { tutorOn: true, extra: 1 }]) {
      const response = await routes.parentSwitch(
        put(body, "session:parent-1"),
        "student-1",
      );
      expect(response.status).toBe(400);
    }
    const crossSite = await routes.parentSwitch(
      put({ tutorOn: true }, "session:parent-1", "https://evil.example"),
      "student-1",
    );
    expect(crossSite.status).toBe(403);
    expect((await settings.get("student-1")).tutorOn).toBe(false);
  });

  it("limits how many changes one client makes", async () => {
    for (let i = 0; i < rateLimits.aiTutorSettings.limit; i++) {
      await routes.parentSwitch(
        put({ tutorOn: i % 2 === 0 }, "session:parent-1"),
        "student-1",
      );
    }
    const response = await routes.parentSwitch(
      put({ tutorOn: true }, "session:parent-1"),
      "student-1",
    );
    expect(response.status).toBe(429);
  });

  describe("why is my answer wrong", () => {
    const whyPath = "/api/v1/practice/questions/ALG-004-Q001/why-wrong";
    const ask = (body: unknown, cookie?: string) => {
      const headers = new Headers({
        origin: site,
        "content-type": "application/json",
      });
      if (cookie) headers.set("cookie", `${sessionCookieName}=${cookie}`);
      return routes.whyWrong(
        new NextRequest(`${site}${whyPath}`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }),
        "ALG-004-Q001",
      );
    };
    const wrong = { response: { type: "text", text: "x = 25" } };

    it("answers a student whose parent turned the tutor on", async () => {
      expect((await ask(wrong, "session:student-1")).status).toBe(403);
      await settings.setTutorOn("student-1", true, now);
      await settings.setStudentAgreed("student-1", now, now);
      const response = await ask(wrong, "session:student-1");
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        answer: "x = 5",
        explanation: "Subtract 5, then divide by 3: x = 5.",
        ai: {
          why: "Take away 5 first, then divide by 3.",
          tip: "Undo in reverse.",
        },
        remaining: 19,
      });
    });

    it("refuses parents, signed-out users, bad input and right answers", async () => {
      await settings.setTutorOn("student-1", true, now);
      await settings.setStudentAgreed("student-1", now, now);
      expect((await ask(wrong)).status).toBe(401);
      expect((await ask(wrong, "session:parent-1")).status).toBe(403);
      expect((await ask({}, "session:student-1")).status).toBe(400);
      const right = await ask(
        { response: { type: "text", text: "x = 5" } },
        "session:student-1",
      );
      expect(right.status).toBe(400);
      expect((await right.json()).error).toBe("not_wrong");
    });

    it("returns 404 for a question the student can't open", async () => {
      const headers = new Headers({
        origin: site,
        "content-type": "application/json",
        cookie: `${sessionCookieName}=session:student-1`,
      });
      const response = await routes.whyWrong(
        new NextRequest(`${site}/api/v1/practice/questions/NOPE/why-wrong`, {
          method: "POST",
          headers,
          body: JSON.stringify(wrong),
        }),
        "NOPE",
      );
      expect(response.status).toBe(404);
    });
  });

  describe("explain it another way", () => {
    const explain = (lessonId: string, cookie?: string, body: unknown = {}) => {
      const headers = new Headers({
        origin: site,
        "content-type": "application/json",
      });
      if (cookie) headers.set("cookie", `${sessionCookieName}=${cookie}`);
      return routes.explain(
        new NextRequest(`${site}/api/v1/learn/lessons/${lessonId}/explain`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }),
        lessonId,
      );
    };

    it("explains a lesson for a student whose parent turned the tutor on", async () => {
      expect((await explain("ALG-004-L01", "session:student-1")).status).toBe(
        403,
      );
      await settings.setTutorOn("student-1", true, now);
      await settings.setStudentAgreed("student-1", now, now);
      const response = await explain("ALG-004-L01", "session:student-1");
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        ai: {
          explanation: "Undo the last step first.",
          example: "x + 2 = 5, so x = 3.",
        },
        remaining: 19,
      });
    });

    it("refuses others, bad input and unknown lessons", async () => {
      await settings.setTutorOn("student-1", true, now);
      await settings.setStudentAgreed("student-1", now, now);
      expect((await explain("ALG-004-L01")).status).toBe(401);
      expect((await explain("ALG-004-L01", "session:parent-1")).status).toBe(
        403,
      );
      expect(
        (await explain("ALG-004-L01", "session:student-1", { x: 1 })).status,
      ).toBe(400);
      expect((await explain("NOPE", "session:student-1")).status).toBe(404);
    });
  });
});
