// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import type { FamilyRepository } from "@/modules/identity/families";
import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { createInMemoryFamilies } from "@/modules/identity/in-memory-families";
import { InMemoryRateLimiter } from "@/modules/identity/rate-limit";

import { createAdminRoutes } from "./admin-routes";
import { sessionCookieName } from "./route-handlers";

const site = "https://learn.example";
const now = new Date("2026-12-24T12:00:00Z");
const email = "new@example.test";

describe("admin routes (ADR-027)", () => {
  let gateway: InMemoryAuthGateway;
  let families: FamilyRepository;
  let erased: string[];
  let events: string[];
  let linked: string[];
  let routes: ReturnType<typeof createAdminRoutes>;

  beforeEach(() => {
    gateway = new InMemoryAuthGateway();
    for (const [uid, role] of [
      ["admin", "admin"],
      ["p1", "parent"],
      ["s1", "student"],
    ] as const) {
      gateway.addAccount(uid, {
        role,
        signInProvider: "password",
        authTime: now,
      });
    }
    families = createInMemoryFamilies();
    erased = [];
    events = [];
    linked = [];
    const limiter = new InMemoryRateLimiter();
    routes = createAdminRoutes({
      rateLimiter: () => limiter,
      gateway: () => gateway,
      families: () => families,
      links: () => ({
        isLinked: async () => false,
        listForParent: async (parentUid) =>
          linked.includes(parentUid)
            ? [{ parentUid, studentId: "s1", createdAt: now }]
            : [],
      }),
      policy: () => ({
        alreadyInvited: ["listed@example.test"],
        hasAdmin: true,
      }),
      eraseParentData: () => [async (uid) => void erased.push(uid)],
      log: (event) => void events.push(event),
      now: () => now,
    });
  });

  function request(method: string, body: unknown, uid: string | null) {
    const headers = new Headers({
      origin: site,
      "content-type": "application/json",
    });
    if (uid) headers.set("cookie", `${sessionCookieName}=session:${uid}`);
    return new NextRequest(`${site}/api/v1/admin/families`, {
      method,
      headers,
      body: JSON.stringify(body),
    });
  }
  const check = (body: unknown, uid: string | null = "admin") =>
    routes.recordCheck(request("PUT", body, uid));
  const remove = (address: string, uid: string | null = "admin") =>
    routes.remove(request("DELETE", { email: address }, uid));
  const good = { email, note: "Neighbour", checked: true };

  it("is for the admin only", async () => {
    await families.recordCheck(email, "Work", now);
    for (const [uid, status] of [
      [null, 401],
      ["p1", 403],
      ["s1", 403],
    ] as const) {
      expect((await check(good, uid)).status).toBe(status);
      expect((await remove(email, uid)).status).toBe(status);
    }
    expect((await families.get(email))?.check?.note).toBe("Work");
  });

  it("invites a family with a check, logging no personal details", async () => {
    for (const bad of [
      { ...good, checked: false },
      { ...good, note: " " },
      { ...good, email: "x" },
      { ...good, extra: 1 },
    ]) {
      expect((await check(bad)).status).toBe(400);
    }
    expect(await families.list()).toEqual([]);
    expect((await check({ ...good, email: " New@Example.test " })).status).toBe(
      204,
    );
    expect(await families.get(email)).toMatchObject({
      invitedAt: now,
      check: { note: "Neighbour", at: now },
    });
    expect(events).toEqual(["admin.family_checked"]);
    expect((await remove(email)).status).toBe(204);
    expect((await remove(email)).status).toBe(404);
  });

  it("declines a waiting family and deletes its account", async () => {
    await families.recordSignUp(email, "p1", now);
    expect((await remove(email)).status).toBe(204);
    expect(gateway.accounts.has("p1")).toBe(false);
    expect(erased).toEqual(["p1"]);
    expect(await families.list()).toEqual([]);
    expect(events).toEqual(["admin.family_declined"]);
  });

  it("never deletes a family that may add, or has, a child", async () => {
    await families.recordSignUp("listed@example.test", "p1", now);
    expect((await remove("listed@example.test")).status).toBe(409);
    await families.deleteForParent("p1");

    await families.recordSignUp(email, "p1", now);
    linked = ["p1"];
    expect((await remove(email)).status).toBe(409);
    linked = [];
    await check(good);
    expect((await remove(email)).status).toBe(409);
    expect(gateway.accounts.has("p1")).toBe(true);
    expect(erased).toEqual([]);
  });
});
