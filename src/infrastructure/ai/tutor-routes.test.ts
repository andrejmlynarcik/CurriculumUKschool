// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryAiTutorSettings } from "@/modules/ai-tutor/in-memory-settings";
import type { AiTutorSettingsRepository } from "@/modules/ai-tutor/settings";
import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { InMemoryRateLimiter, rateLimits } from "@/modules/identity/rate-limit";

import { sessionCookieName } from "../auth/route-handlers";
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
      updatedAt: now,
    });

    const off = await routes.parentSwitch(
      put({ tutorOn: false }, "session:parent-1"),
      "student-1",
    );
    expect(await off.json()).toEqual({ tutorOn: false });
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
});
