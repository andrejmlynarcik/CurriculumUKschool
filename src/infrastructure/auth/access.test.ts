// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createInMemoryIdentityRepositories } from "@/modules/identity/in-memory-repositories";
import type { SessionUser } from "@/modules/identity/session";

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  repos: undefined as unknown,
}));

vi.mock("./index", () => ({
  backendTimeoutMs: 1000,
  getCurrentUser: async () => state.user,
}));
vi.mock("@/infrastructure/repositories", () => ({
  getIdentityRepositories: () => state.repos,
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  notFound: () => {
    throw new Error("not-found");
  },
}));

import { requireRole, requireStudentAccess } from "./access";

describe("requireRole", () => {
  it("returns a user with the role", async () => {
    state.user = { uid: "p1", role: "parent" };

    await expect(requireRole("parent")).resolves.toEqual(state.user);
  });

  it.each([
    [null, "parent", "redirect:/parent/sign-in"],
    [{ uid: "s1", role: "student" }, "parent", "redirect:/parent/sign-in"],
    [{ uid: "p1", role: "parent" }, "student", "redirect:/student/sign-in"],
  ] as const)("redirects %j away from %s pages", async (user, role, error) => {
    state.user = user;

    await expect(requireRole(role)).rejects.toThrow(error);
  });
});

describe("requireStudentAccess", () => {
  let studentId: string;

  beforeEach(async () => {
    const repos = createInMemoryIdentityRepositories();
    state.repos = repos;
    studentId = (
      await repos.studentProfiles.create({
        username: "alex_8",
        displayName: "Alex",
        parentUid: "p1",
      })
    ).id;
  });

  it("lets the linked parent and the student themself in", async () => {
    state.user = { uid: "p1", role: "parent" };
    await expect(
      requireStudentAccess(studentId, "parent"),
    ).resolves.toMatchObject({ student: { displayName: "Alex" } });

    state.user = { uid: studentId, role: "student" };
    await expect(
      requireStudentAccess(studentId, "student"),
    ).resolves.toMatchObject({ student: { id: studentId } });
  });

  it("returns 404 for unlinked or unknown students", async () => {
    state.user = { uid: "p2", role: "parent" };
    await expect(requireStudentAccess(studentId, "parent")).rejects.toThrow(
      "not-found",
    );

    state.user = { uid: "p1", role: "parent" };
    await expect(requireStudentAccess("missing", "parent")).rejects.toThrow(
      "not-found",
    );

    state.user = { uid: "other-student", role: "student" };
    await expect(requireStudentAccess(studentId, "student")).rejects.toThrow(
      "not-found",
    );
  });

  it("sends signed-out visitors to sign in", async () => {
    state.user = null;

    await expect(requireStudentAccess(studentId, "parent")).rejects.toThrow(
      "redirect:/parent/sign-in",
    );
  });
});
