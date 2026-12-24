// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { createInMemoryIdentityRepositories } from "@/modules/identity/in-memory-repositories";
import type { PinHasher } from "@/modules/identity/pin";
import { InMemoryRateLimiter, rateLimits } from "@/modules/identity/rate-limit";

import { sessionCookieName } from "./route-handlers";
import { createStudentRoutes } from "./student-routes";

const site = "https://learn.example";
const now = new Date("2026-12-04T12:00:00Z");
const hasher: PinHasher = {
  hash: async (pin) => `hashed:${pin}`,
  verify: async (pin, hash) => hash === `hashed:${pin}`,
};

function request(
  method: string,
  path: string,
  body: unknown,
  { cookie, origin = site }: { cookie?: string; origin?: string } = {},
) {
  const headers = new Headers({ "content-type": "application/json", origin });
  if (cookie) headers.set("cookie", `${sessionCookieName}=${cookie}`);
  return new NextRequest(`${site}${path}`, {
    method,
    headers,
    body: JSON.stringify(body),
  });
}

describe("student routes", () => {
  let gateway: InMemoryAuthGateway;
  let routes: ReturnType<typeof createStudentRoutes>;
  let erasedParents: string[];
  let mayAdd: boolean;

  beforeEach(() => {
    erasedParents = [];
    mayAdd = true;
    gateway = new InMemoryAuthGateway();
    gateway.addAccount("parent-1", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
    const repos = createInMemoryIdentityRepositories();
    const limiter = new InMemoryRateLimiter();
    routes = createStudentRoutes({
      rateLimiter: () => limiter,
      gateway: () => gateway,
      repos: () => repos,
      hasher: () => hasher,
      now: () => now,
      mayAddStudents: async (uid) => mayAdd && uid === "parent-1",
      eraseParentData: () => [
        async (parentUid) => void erasedParents.push(parentUid),
      ],
      exportStudentData: () => [
        async () => ({ examSchedules: [{ subjectId: "mathematics" }] }),
      ],
    });
  });

  const create = (body: unknown, cookie = "session:parent-1") =>
    routes.createStudent(
      request("POST", "/api/v1/parent/students", body, { cookie }),
    );
  const signIn = (body: unknown, ip?: string) => {
    const signInRequest = request("POST", "/api/v1/auth/student-sign-in", body);
    if (ip) signInRequest.headers.set("x-real-ip", ip);
    return routes.signIn(signInRequest);
  };

  it("limits changes to student accounts per client", async () => {
    const { limit } = rateLimits.studentAccountChanges;
    for (let i = 0; i < limit; i += 1) {
      expect((await create({})).status).toBe(400);
    }
    expect((await create({})).status).toBe(429);
  });

  it("lets a parent add a child only after the admin's check (ADR-027)", async () => {
    mayAdd = false;
    const response = await create({
      username: "alex_8",
      displayName: "Alex",
      pin: "2749",
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "awaiting_check" });
  });

  it("lets a signed-in parent create a student", async () => {
    const response = await create({
      username: "alex_8",
      displayName: "Alex",
      pin: "2749",
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      student: {
        id: expect.any(String) as unknown,
        username: "alex_8",
        displayName: "Alex",
      },
    });
  });

  it("requires a parent session to create students", async () => {
    const body = { username: "alex_8", displayName: "Alex", pin: "2749" };

    expect((await create(body, "")).status).toBe(401);
    gateway.addAccount("s1", {
      role: "student",
      signInProvider: "custom",
      authTime: now,
    });
    expect((await create(body, "session:s1")).status).toBe(403);
  });

  it("returns field errors and 409 for a taken username", async () => {
    const invalid = await create({
      username: "alex_8",
      displayName: "Alex",
      pin: "1111",
    });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({
      error: "invalid_input",
      fields: { pin: "is too easy to guess" },
    });

    const body = { username: "alex_8", displayName: "Alex", pin: "2749" };
    await create(body);
    const taken = await create(body);
    expect(taken.status).toBe(409);
    expect(await taken.json()).toEqual({ error: "username_taken" });
  });

  it("signs a student in and locks out with Retry-After", async () => {
    await create({ username: "alex_8", displayName: "Alex", pin: "2749" });

    const ok = await signIn({ username: "alex_8", pin: "2749" });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({
      customToken: expect.stringMatching(/^custom:/) as unknown,
    });

    for (let i = 0; i < 5; i++) {
      const wrong = await signIn({ username: "alex_8", pin: "9999" });
      expect(wrong.status).toBe(401);
      expect(await wrong.json()).toEqual({ error: "invalid_credentials" });
    }
    const locked = await signIn({ username: "alex_8", pin: "2749" });
    expect(locked.status).toBe(429);
    expect(locked.headers.get("retry-after")).toBe("900");
  });

  it("limits sign-in attempts from one client across usernames", async () => {
    const { limit, windowMs } = rateLimits.studentSignIn;
    for (let i = 0; i < limit; i++) {
      const attempt = await signIn(
        { username: `guess_${i}`, pin: "2749" },
        "203.0.113.7",
      );
      expect(attempt.status).toBe(401);
    }

    const limited = await signIn(
      { username: "guess_x", pin: "2749" },
      "203.0.113.7",
    );
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rate_limited" });
    expect(limited.headers.get("retry-after")).toBe(String(windowMs / 1000));

    const otherClient = await signIn(
      { username: "guess_x", pin: "2749" },
      "198.51.100.4",
    );
    expect(otherClient.status).toBe(401);
  });

  it("refuses cross-site student sign-in", async () => {
    const response = await routes.signIn(
      request(
        "POST",
        "/api/v1/auth/student-sign-in",
        { username: "alex_8", pin: "2749" },
        { origin: "https://evil.example" },
      ),
    );

    expect(response.status).toBe(403);
  });

  it("resets a PIN only for a linked student", async () => {
    const created = (await (
      await create({ username: "alex_8", displayName: "Alex", pin: "2749" })
    ).json()) as { student: { id: string } };
    const id = created.student.id;
    gateway.addAccount("parent-2", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
    const reset = (cookie: string) =>
      routes.resetPin(
        request(
          "PUT",
          `/api/v1/parent/students/${id}/pin`,
          { pin: "5081" },
          { cookie },
        ),
        id,
      );

    expect((await reset("session:parent-2")).status).toBe(404);
    expect((await reset("session:parent-1")).status).toBe(204);
    expect((await signIn({ username: "alex_8", pin: "5081" })).status).toBe(
      200,
    );
  });

  it("keeps a student's account only for a linked parent (ADR-021)", async () => {
    const created = (await (
      await create({ username: "alex_8", displayName: "Alex", pin: "2749" })
    ).json()) as { student: { id: string } };
    const id = created.student.id;
    gateway.addAccount("parent-2", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
    const keep = (cookie: string) =>
      routes.keepStudent(
        request("POST", `/api/v1/parent/students/${id}/keep`, {}, { cookie }),
        id,
      );

    expect((await keep("session:parent-2")).status).toBe(404);
    const kept = await keep("session:parent-1");
    expect(kept.status).toBe(200);
    expect(await kept.json()).toEqual({ deleteOn: expect.any(String) });
  });

  it("deletes a student for their parent, after confirmation", async () => {
    const created = (await (
      await create({ username: "alex_8", displayName: "Alex", pin: "2749" })
    ).json()) as { student: { id: string } };
    const id = created.student.id;
    gateway.addAccount("parent-2", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
    const remove = (confirmUsername: string, cookie: string) =>
      routes.deleteStudent(
        request(
          "DELETE",
          `/api/v1/parent/students/${id}`,
          { confirmUsername },
          { cookie },
        ),
        id,
      );

    expect((await remove("alex_8", "")).status).toBe(401);
    expect((await remove("alex_8", "session:parent-2")).status).toBe(404);
    const mismatch = await remove("alex", "session:parent-1");
    expect(mismatch.status).toBe(400);
    expect(await mismatch.json()).toMatchObject({
      fields: { confirmUsername: "does not match the username" },
    });
    expect((await remove("alex_8", "session:parent-1")).status).toBe(204);
    expect((await signIn({ username: "alex_8", pin: "2749" })).status).toBe(
      401,
    );
  });

  it("sends a linked parent their student's data as a file", async () => {
    const created = (await (
      await create({ username: "alex_8", displayName: "Alex", pin: "2749" })
    ).json()) as { student: { id: string } };
    const id = created.student.id;
    gateway.addAccount("parent-2", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
    const download = (cookie: string, origin?: string) =>
      routes.exportStudent(
        request(
          "POST",
          `/api/v1/parent/students/${id}/export`,
          {},
          {
            cookie,
            origin,
          },
        ),
        id,
      );

    expect((await download("")).status).toBe(401);
    expect((await download("session:parent-2")).status).toBe(404);
    expect(
      (await download("session:parent-1", "https://evil.example")).status,
    ).toBe(403);

    const response = await download("session:parent-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="alex_8-data-2026-12-04.json"',
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({
      format: "year8-student-export/1",
      student: { id, username: "alex_8" },
      examSchedules: [{ subjectId: "mathematics" }],
    });
    expect(text).not.toContain("hashed:2749");
  });

  it("limits data downloads from one client", async () => {
    const created = (await (
      await create({ username: "alex_8", displayName: "Alex", pin: "2749" })
    ).json()) as { student: { id: string } };
    const id = created.student.id;
    const download = () =>
      routes.exportStudent(
        request(
          "POST",
          `/api/v1/parent/students/${id}/export`,
          {},
          {
            cookie: "session:parent-1",
          },
        ),
        id,
      );
    for (let i = 0; i < rateLimits.studentDataExports.limit; i++) {
      expect((await download()).status).toBe(200);
    }
    expect((await download()).status).toBe(429);
  });

  it("deletes a parent and their students after a fresh sign-in", async () => {
    await create({ username: "alex_8", displayName: "Alex", pin: "2749" });
    const remove = (idToken: unknown, cookie = "session:parent-1") =>
      routes.deleteParent(
        request("DELETE", "/api/v1/parent/account", { idToken }, { cookie }),
      );

    expect((await remove("parent-1", "")).status).toBe(401);
    expect((await remove(42)).status).toBe(400);
    const stale = gateway.accounts.get("parent-1");
    if (stale) stale.authTime = new Date(now.getTime() - 10 * 60_000);
    expect((await remove("parent-1")).status).toBe(401);
    if (stale) stale.authTime = now;
    expect(erasedParents).toEqual([]);

    const response = await remove("parent-1");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ studentsDeleted: 1 });
    expect(response.headers.get("set-cookie")).toMatch(
      new RegExp(`^${sessionCookieName}=;.*Max-Age=0`, "i"),
    );
    expect(gateway.accounts.has("parent-1")).toBe(false);
    expect(erasedParents).toEqual(["parent-1"]);
    expect((await signIn({ username: "alex_8", pin: "2749" })).status).toBe(
      401,
    );
  });

  it("refuses cross-site parent deletion", async () => {
    const response = await routes.deleteParent(
      request(
        "DELETE",
        "/api/v1/parent/account",
        { idToken: "parent-1" },
        { cookie: "session:parent-1", origin: "https://evil.example" },
      ),
    );
    expect(response.status).toBe(403);
    expect(gateway.accounts.has("parent-1")).toBe(true);
  });
});
