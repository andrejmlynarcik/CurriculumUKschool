import { beforeEach, describe, expect, it } from "vitest";

import { InMemoryAuthGateway } from "./in-memory-auth-gateway";
import { createInMemoryIdentityRepositories } from "./in-memory-repositories";
import {
  AuthError,
  canAccessStudent,
  parentAllowlist,
  registerParent,
  startSession,
  toSessionUser,
  trustedRole,
} from "./session";

const now = new Date("2026-12-04T12:00:00Z");
const anyone = { kind: "anyone" } as const;
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

async function expectAuthError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(AuthError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe("registerParent", () => {
  let gateway: InMemoryAuthGateway;
  beforeEach(() => {
    gateway = new InMemoryAuthGateway();
  });

  it("gives a new email/password account the parent role", async () => {
    gateway.addAccount("p1", { signInProvider: "password", authTime: now });

    expect(await registerParent(gateway, "p1", anyone)).toEqual({
      uid: "p1",
      role: "parent",
    });
    expect(gateway.accounts.get("p1")?.role).toBe("parent");
  });

  it("waits until the parent has confirmed their email address", async () => {
    gateway.addAccount("p1", {
      signInProvider: "password",
      authTime: now,
      email: "parent@example.test",
      emailVerified: false,
    });

    await expectAuthError(
      registerParent(gateway, "p1", anyone),
      "email_not_verified",
    );
    expect(gateway.accounts.get("p1")?.role).toBeUndefined();
  });

  it("is idempotent for parents", async () => {
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
    });

    await expect(registerParent(gateway, "p1", anyone)).resolves.toMatchObject({
      role: "parent",
    });
  });

  it("never turns a student into a parent", async () => {
    gateway.addAccount("s1", {
      role: "student",
      signInProvider: "custom",
      authTime: now,
    });

    await expectAuthError(
      registerParent(gateway, "s1", anyone),
      "role_conflict",
    );
  });

  it("refuses accounts from other sign-in methods", async () => {
    gateway.addAccount("x", { signInProvider: "custom", authTime: now });
    gateway.addAccount("anon", { signInProvider: "anonymous", authTime: now });

    await expectAuthError(
      registerParent(gateway, "x", anyone),
      "provider_not_allowed",
    );
    await expectAuthError(
      registerParent(gateway, "anon", anyone),
      "provider_not_allowed",
    );
    expect(gateway.accounts.get("x")?.role).toBeUndefined();
  });

  it.each([undefined, "", 42, "unknown-token"])(
    "rejects invalid token %j",
    async (token) => {
      await expectAuthError(
        registerParent(gateway, token, anyone),
        "invalid_token",
      );
    },
  );
});

describe("registerParent with an allowlist", () => {
  const invited = parentAllowlist([" Parent@Example.test "]);
  let gateway: InMemoryAuthGateway;
  beforeEach(() => {
    gateway = new InMemoryAuthGateway();
  });

  it("says an uninvited address is not invited, confirmed or not", async () => {
    gateway.addAccount("p5", {
      signInProvider: "password",
      authTime: now,
      email: "someone@example.test",
      emailVerified: false,
    });

    await expectAuthError(
      registerParent(gateway, "p5", invited),
      "not_invited",
    );
  });

  it("accepts an invited email in any letter case", async () => {
    gateway.addAccount("p1", {
      signInProvider: "password",
      authTime: now,
      email: "PARENT@example.TEST",
    });

    await expect(registerParent(gateway, "p1", invited)).resolves.toEqual({
      uid: "p1",
      role: "parent",
    });
  });

  it("refuses emails that were not invited, and accounts with none", async () => {
    gateway.addAccount("p2", {
      signInProvider: "password",
      authTime: now,
      email: "someone@example.test",
    });
    gateway.addAccount("p3", { signInProvider: "password", authTime: now });

    await expectAuthError(
      registerParent(gateway, "p2", invited),
      "not_invited",
    );
    await expectAuthError(
      registerParent(gateway, "p3", invited),
      "not_invited",
    );
    expect(gateway.accounts.get("p2")?.role).toBeUndefined();
  });

  it("still lets existing parents through", async () => {
    gateway.addAccount("p4", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
      email: "removed@example.test",
    });

    await expect(registerParent(gateway, "p4", invited)).resolves.toEqual({
      uid: "p4",
      role: "parent",
    });
  });
});

describe("startSession", () => {
  let gateway: InMemoryAuthGateway;
  beforeEach(() => {
    gateway = new InMemoryAuthGateway();
  });

  it("creates a parent session lasting 5 days", async () => {
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: minutesAgo(1),
    });

    expect(await startSession(gateway, "p1", now)).toEqual({
      user: { uid: "p1", role: "parent" },
      cookie: "session:p1",
      maxAgeSeconds: 5 * 24 * 60 * 60,
    });
  });

  it("refuses a parent with an unconfirmed email, but not a student", async () => {
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
      emailVerified: false,
    });
    gateway.addAccount("s1", {
      role: "student",
      signInProvider: "custom",
      authTime: now,
      emailVerified: false,
    });

    await expectAuthError(
      startSession(gateway, "p1", now),
      "email_not_verified",
    );
    await expect(startSession(gateway, "s1", now)).resolves.toMatchObject({
      user: { role: "student" },
    });
  });

  it("lets students in only through the PIN check, adults by password", async () => {
    gateway.addAccount("s1", {
      role: "student",
      signInProvider: "password",
      authTime: now,
    });
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "custom",
      authTime: now,
    });

    for (const uid of ["s1", "p1"]) {
      await expectAuthError(
        startSession(gateway, uid, now),
        "provider_not_allowed",
      );
    }
  });

  it("creates shorter student sessions", async () => {
    gateway.addAccount("s1", {
      role: "student",
      signInProvider: "custom",
      authTime: now,
    });

    expect((await startSession(gateway, "s1", now)).maxAgeSeconds).toBe(
      12 * 60 * 60,
    );
  });

  it("requires a role", async () => {
    gateway.addAccount("p1", { signInProvider: "password", authTime: now });

    await expectAuthError(startSession(gateway, "p1", now), "no_role");
  });

  it("requires a recent sign-in", async () => {
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: minutesAgo(6),
    });

    await expectAuthError(startSession(gateway, "p1", now), "stale_sign_in");
  });

  it("rejects revoked or unknown tokens", async () => {
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: now,
      revoked: true,
    });

    await expectAuthError(startSession(gateway, "p1", now), "invalid_token");
    await expectAuthError(
      startSession(gateway, "nobody", now),
      "invalid_token",
    );
  });
});

describe("toSessionUser", () => {
  it("accepts a valid UID and role", () => {
    expect(toSessionUser({ uid: "u1", role: "student" })).toEqual({
      uid: "u1",
      role: "student",
    });
  });

  it.each([
    { uid: "u1" },
    { uid: "u1", role: "owner" },
    { uid: "a/b", role: "parent" },
    { uid: 5, role: "parent" },
  ])("rejects %j", (claims) => {
    expect(toSessionUser(claims)).toBeNull();
  });
});

describe("trustedRole", () => {
  const claims = {
    role: "admin",
    email: "admin@example.test",
    emailVerified: true,
  };

  it("believes the admin role only for the confirmed admin address (ADR-027)", () => {
    expect(trustedRole(claims, "Admin@example.test")).toBe("admin");
    expect(trustedRole(claims, undefined)).toBeUndefined();
    expect(trustedRole(claims, "other@example.test")).toBeUndefined();
    expect(
      trustedRole({ ...claims, emailVerified: false }, "admin@example.test"),
    ).toBeUndefined();
    expect(
      trustedRole({ role: "admin", emailVerified: true }, "admin@example.test"),
    ).toBeUndefined();
  });

  it("believes other known roles as they are", () => {
    expect(trustedRole({ ...claims, role: "parent" }, undefined)).toBe(
      "parent",
    );
    expect(trustedRole({ ...claims, role: "owner" }, undefined)).toBe(
      undefined,
    );
  });
});

describe("canAccessStudent", () => {
  it("lets an admin see no student, even with a link (ADR-027)", async () => {
    const repos = createInMemoryIdentityRepositories();
    const child = await repos.studentProfiles.create({
      username: "alex_8",
      displayName: "Alex",
      parentUid: "a1",
    });
    expect(
      await canAccessStudent(
        { uid: "a1", role: "admin" },
        child.id,
        repos.parentStudentLinks,
      ),
    ).toBe(false);
  });

  it("lets students see only their own data", async () => {
    const { parentStudentLinks } = createInMemoryIdentityRepositories();
    const student = { uid: "s1", role: "student" } as const;

    expect(await canAccessStudent(student, "s1", parentStudentLinks)).toBe(
      true,
    );
    expect(await canAccessStudent(student, "s2", parentStudentLinks)).toBe(
      false,
    );
  });

  it("lets parents see only linked students", async () => {
    const repos = createInMemoryIdentityRepositories();
    const child = await repos.studentProfiles.create({
      username: "alex_8",
      displayName: "Alex",
      parentUid: "p1",
    });

    expect(
      await canAccessStudent(
        { uid: "p1", role: "parent" },
        child.id,
        repos.parentStudentLinks,
      ),
    ).toBe(true);
    expect(
      await canAccessStudent(
        { uid: "p2", role: "parent" },
        child.id,
        repos.parentStudentLinks,
      ),
    ).toBe(false);
    // A parent's UID is not a student ID they can access.
    expect(
      await canAccessStudent(
        { uid: "p1", role: "parent" },
        "p1",
        repos.parentStudentLinks,
      ),
    ).toBe(false);
  });
});
