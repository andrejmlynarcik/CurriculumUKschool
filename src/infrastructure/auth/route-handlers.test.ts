// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";

import { createSessionRoutes, sessionCookieName } from "./route-handlers";

const site = "https://learn.example";
const now = new Date("2026-12-04T12:00:00Z");

function request(
  method: string,
  path: string,
  {
    body,
    origin = site,
    contentType = "application/json",
    cookie,
  }: {
    body?: unknown;
    origin?: string | null;
    contentType?: string;
    cookie?: string;
  } = {},
) {
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  if (body !== undefined) headers.set("content-type", contentType);
  if (cookie) headers.set("cookie", `${sessionCookieName}=${cookie}`);
  return new NextRequest(`${site}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("session routes", () => {
  let gateway: InMemoryAuthGateway;
  let routes: ReturnType<typeof createSessionRoutes>;

  beforeEach(() => {
    gateway = new InMemoryAuthGateway();
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
    routes = createSessionRoutes({
      gateway: () => gateway,
      secureCookies: true,
      now: () => now,
    });
  });

  it("sets a secure HttpOnly SameSite=Strict session cookie", async () => {
    const response = await routes.createSession(
      request("POST", "/api/v1/auth/session", { body: { idToken: "p1" } }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: { uid: "p1", role: "parent" },
    });
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${sessionCookieName}=session%3Ap1`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    expect(setCookie).toContain("Max-Age=432000");
  });

  it.each([
    ["another site", { origin: "https://evil.example" }],
    ["no Origin header", { origin: null }],
    ["a form post", { contentType: "application/x-www-form-urlencoded" }],
  ])("refuses requests from %s", async (_, overrides) => {
    const response = await routes.createSession(
      request("POST", "/api/v1/auth/session", {
        body: { idToken: "p1" },
        ...overrides,
      }),
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects bad tokens without echoing them", async () => {
    const response = await routes.createSession(
      request("POST", "/api/v1/auth/session", {
        body: { idToken: "secret-token-value" },
      }),
    );

    expect(response.status).toBe(401);
    const text = await response.text();
    expect(text).toBe('{"error":"invalid_token"}');
  });

  it("returns 403 no_role for accounts without a role", async () => {
    gateway.addAccount("new", { signInProvider: "password", authTime: now });

    const response = await routes.createSession(
      request("POST", "/api/v1/auth/session", { body: { idToken: "new" } }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "no_role" });
  });

  it("returns 503 when authentication is not configured", async () => {
    const unavailable = createSessionRoutes({
      gateway: () => null,
      secureCookies: true,
    });

    const response = await unavailable.createSession(
      request("POST", "/api/v1/auth/session", { body: { idToken: "p1" } }),
    );

    expect(response.status).toBe(503);
  });

  it("registers a parent", async () => {
    gateway.addAccount("new", { signInProvider: "password", authTime: now });

    const response = await routes.registerParent(
      request("POST", "/api/v1/auth/parents", { body: { idToken: "new" } }),
    );

    expect(response.status).toBe(200);
    expect(gateway.accounts.get("new")?.role).toBe("parent");
  });

  it("signs out everywhere and clears the cookie", async () => {
    const response = await routes.deleteSession(
      request("DELETE", "/api/v1/auth/session", { cookie: "session:p1" }),
    );

    expect(response.status).toBe(204);
    expect(gateway.accounts.get("p1")?.revoked).toBe(true);
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });

  it("refuses cross-site sign-out", async () => {
    const response = await routes.deleteSession(
      request("DELETE", "/api/v1/auth/session", {
        cookie: "session:p1",
        origin: "https://evil.example",
      }),
    );

    expect(response.status).toBe(403);
    expect(gateway.accounts.get("p1")?.revoked).toBeUndefined();
  });
});
