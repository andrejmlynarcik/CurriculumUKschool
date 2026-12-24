// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import type { FamilyRepository } from "@/modules/identity/families";
import { createInMemoryFamilies } from "@/modules/identity/in-memory-families";
import { InMemoryAuthGateway } from "@/modules/identity/in-memory-auth-gateway";
import { InMemoryRateLimiter, rateLimits } from "@/modules/identity/rate-limit";
import { createInMemoryTermsAcceptances } from "@/modules/identity/in-memory-terms";
import { currentTerms } from "@/modules/identity/terms";
import {
  parentAllowlist,
  type ParentSignUpPolicy,
} from "@/modules/identity/session";

import {
  clientKey,
  createSessionRoutes,
  sessionCookieName,
} from "./route-handlers";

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
  let limiter: InMemoryRateLimiter;
  let signUpPolicy: ParentSignUpPolicy;
  let terms: ReturnType<typeof createInMemoryTermsAcceptances>;
  let families: FamilyRepository;
  const termsVersion = currentTerms.version;
  const parentalResponsibility = true;

  beforeEach(() => {
    limiter = new InMemoryRateLimiter();
    terms = createInMemoryTermsAcceptances();
    families = createInMemoryFamilies();
    signUpPolicy = { kind: "anyone" };
    gateway = new InMemoryAuthGateway();
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });
    routes = createSessionRoutes({
      rateLimiter: () => limiter,
      parentSignUp: () => signUpPolicy,
      adminEmail: "admin@example.test",
      terms: () => terms,
      families: () => families,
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
      rateLimiter: () => limiter,
      parentSignUp: () => signUpPolicy,
      terms: () => terms,
      families: () => families,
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
      request("POST", "/api/v1/auth/parents", {
        body: { idToken: "new", termsVersion, parentalResponsibility },
      }),
    );

    expect(response.status).toBe(200);
    expect(gateway.accounts.get("new")?.role).toBe("parent");
    expect(await terms.get("new")).toEqual({
      version: termsVersion,
      acceptedAt: now,
      parentalResponsibility: true,
    });
  });

  it.each([undefined, true, "2020-01-01"])(
    "refuses to register a parent who agreed to %s, not the current terms",
    async (agreed) => {
      gateway.addAccount("new", { signInProvider: "password", authTime: now });

      const response = await routes.registerParent(
        request("POST", "/api/v1/auth/parents", {
          body: { idToken: "new", termsVersion: agreed },
        }),
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "terms_required" });
      expect(gateway.accounts.get("new")?.role).toBeUndefined();
      expect(await terms.get("new")).toBeNull();
    },
  );

  it("refuses to register a parent without parental responsibility", async () => {
    gateway.addAccount("new", { signInProvider: "password", authTime: now });

    const response = await routes.registerParent(
      request("POST", "/api/v1/auth/parents", {
        body: { idToken: "new", termsVersion },
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "responsibility_required" });
    expect(gateway.accounts.get("new")?.role).toBeUndefined();
    expect(await terms.get("new")).toBeNull();
  });

  it("records a signed-in parent's agreement, for that parent only", async () => {
    gateway.addAccount("s1", {
      role: "student",
      signInProvider: "custom",
      authTime: now,
    });
    const accept = (
      cookie?: string,
      body: object = { termsVersion, parentalResponsibility },
    ) =>
      routes.acceptTerms(
        request("POST", "/api/v1/parent/terms", { body, cookie }),
      );

    expect((await accept()).status).toBe(401);
    expect((await accept("session:s1")).status).toBe(403);
    expect((await accept("session:p1", {})).status).toBe(400);
    expect(await terms.get("p1")).toBeNull();

    // An ID in the body is ignored: the session says who agrees.
    const response = await accept("session:p1", {
      termsVersion,
      parentalResponsibility,
      parentUid: "p2",
    });
    expect(response.status).toBe(204);
    expect((await terms.get("p1"))?.version).toBe(termsVersion);
    expect(await terms.get("p2")).toBeNull();
  });

  it("refuses parents whose email was not invited", async () => {
    signUpPolicy = parentAllowlist(["invited@example.test"]);
    gateway.addAccount("stranger", {
      signInProvider: "password",
      authTime: now,
      email: "stranger@example.test",
    });

    const response = await routes.registerParent(
      request("POST", "/api/v1/auth/parents", {
        body: { idToken: "stranger", termsVersion, parentalResponsibility },
      }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "not_invited" });
  });

  it("records nothing until the parent confirms their email address", async () => {
    gateway.addAccount("new", {
      signInProvider: "password",
      authTime: now,
      emailVerified: false,
    });
    const register = () =>
      routes.registerParent(
        request("POST", "/api/v1/auth/parents", {
          body: {
            idToken: "new",
            termsVersion,
            parentalResponsibility,
            emailVerified: true,
          },
        }),
      );

    // What the browser claims about the address is ignored.
    const refused = await register();
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: "email_not_verified" });
    expect(gateway.accounts.get("new")?.role).toBeUndefined();
    expect(await terms.get("new")).toBeNull();

    gateway.accounts.get("new")!.emailVerified = true;
    expect((await register()).status).toBe(200);
    expect(await terms.get("new")).not.toBeNull();
  });

  it("gives the admin role only to the confirmed admin address (ADR-027)", async () => {
    const register = (idToken: string) =>
      routes.registerAdmin(
        request("POST", "/api/v1/auth/admin", { body: { idToken } }),
      );
    const add = (uid: string, account: object) =>
      gateway.addAccount(uid, {
        signInProvider: "password",
        authTime: now,
        email: "admin@example.test",
        ...account,
      });
    add("stranger", { email: "stranger@example.test" });
    add("unconfirmed", { emailVerified: false });
    add("parent", { role: "parent" });
    add("custom", { signInProvider: "custom" });
    for (const [uid, code] of [
      ["stranger", "not_admin"],
      ["unconfirmed", "email_not_verified"],
      ["parent", "role_conflict"],
      ["custom", "provider_not_allowed"],
    ] as const) {
      const response = await register(uid);
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: code });
      expect(gateway.accounts.get(uid)?.role).not.toBe("admin");
    }

    add("admin", {});
    // The admin address can't become a parent account.
    const asParent = await routes.registerParent(
      request("POST", "/api/v1/auth/parents", {
        body: { idToken: "admin", termsVersion, parentalResponsibility },
      }),
    );
    expect(await asParent.json()).toEqual({ error: "role_conflict" });

    expect((await register("admin")).status).toBe(200);
    const session = await routes.createSession(
      request("POST", "/api/v1/auth/session", { body: { idToken: "admin" } }),
    );
    expect(session.status).toBe(200);
    expect(session.headers.get("set-cookie")).toContain("Max-Age=3600");
  });

  it("limits parent registrations per client", async () => {
    for (let i = 0; i < rateLimits.parentRegistration.limit; i++) {
      gateway.addAccount(`new-${i}`, {
        signInProvider: "password",
        authTime: now,
      });
      const response = await routes.registerParent(
        request("POST", "/api/v1/auth/parents", {
          body: { idToken: `new-${i}`, termsVersion, parentalResponsibility },
        }),
      );
      expect(response.status).toBe(200);
    }

    const limited = await routes.registerParent(
      request("POST", "/api/v1/auth/parents", { body: { idToken: "new-0" } }),
    );
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rate_limited" });
    expect(limited.headers.get("retry-after")).toBe("3600");
  });

  it("tells the header who is signed in, without the uid", async () => {
    const signedIn = await routes.getSession(
      request("GET", "/api/v1/auth/session", { cookie: "session:p1" }),
    );
    expect(await signedIn.json()).toEqual({ user: { role: "parent" } });
    expect(signedIn.headers.get("cache-control")).toBe("private, no-store");

    // Display only: no revocation lookup. Pages still refuse the session.
    gateway.accounts.get("p1")!.revoked = true;
    const revoked = await routes.getSession(
      request("GET", "/api/v1/auth/session", { cookie: "session:p1" }),
    );
    expect(await revoked.json()).toEqual({ user: { role: "parent" } });
    expect(await gateway.verifySessionCookie("session:p1")).toBeNull();

    for (const cookie of [undefined, "session:unknown"]) {
      const signedOut = await routes.getSession(
        request("GET", "/api/v1/auth/session", { cookie }),
      );
      expect(await signedOut.json()).toEqual({ user: null });
    }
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

describe("clientKey", () => {
  const from = (headers: Record<string, string>) =>
    new NextRequest(`${site}/api/v1/auth/student-sign-in`, { headers });

  it("never contains the IP address and is stable per client", () => {
    const key = clientKey(from({ "x-real-ip": "203.0.113.7" }));

    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).toBe(clientKey(from({ "x-real-ip": "203.0.113.7" })));
    expect(key).not.toBe(clientKey(from({ "x-real-ip": "203.0.113.8" })));
  });

  it("uses the first forwarded address when x-real-ip is absent", () => {
    expect(
      clientKey(from({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })),
    ).toBe(clientKey(from({ "x-real-ip": "203.0.113.7" })));
  });

  it("keys with an HMAC when a secret is configured", () => {
    const request = from({ "x-real-ip": "203.0.113.7" });

    expect(clientKey(request, "s".repeat(32))).not.toBe(clientKey(request));
  });
});
