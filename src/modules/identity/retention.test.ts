import { beforeEach, describe, expect, it } from "vitest";

import { InMemoryAuthGateway } from "./in-memory-auth-gateway";
import { createInMemoryIdentityRepositories } from "./in-memory-repositories";
import type { PinHasher } from "./pin";
import { addMonths, inactiveBefore, retentionStatus } from "./retention";
import {
  StudentAccountError,
  createStudentAccount,
  deleteInactiveStudents,
  keepStudentAccount,
  signInStudent,
  type StudentAccountDeps,
} from "./student-accounts";

const fakeHasher: PinHasher = {
  hash: async (pin) => `hashed:${pin}`,
  verify: async (pin, hash) => hash === `hashed:${pin}`,
};
const parent = { uid: "parent-1", role: "parent" } as const;
const otherParent = { uid: "parent-2", role: "parent" } as const;

describe("retention rules (ADR-021)", () => {
  it("adds calendar months, keeping the day where it exists", () => {
    expect(addMonths(new Date("2026-01-15T09:30:00Z"), 12)).toEqual(
      new Date("2027-01-15T09:30:00Z"),
    );
    expect(addMonths(new Date("2026-03-31T00:00:00Z"), 11)).toEqual(
      new Date("2027-02-28T00:00:00Z"),
    );
    expect(addMonths(new Date("2026-12-20T00:00:00Z"), -12)).toEqual(
      new Date("2025-12-20T00:00:00Z"),
    );
  });

  it("warns from 11 months and deletes at 12", () => {
    const activeAt = new Date("2026-01-10T12:00:00Z");
    expect(retentionStatus(activeAt, new Date("2026-12-09T12:00:00Z"))).toEqual(
      { deleteOn: new Date("2027-01-10T12:00:00Z"), warn: false },
    );
    expect(
      retentionStatus(activeAt, new Date("2026-12-10T12:00:00Z")).warn,
    ).toBe(true);
    expect(inactiveBefore(new Date("2027-01-10T12:00:00Z"))).toEqual(activeAt);
  });
});

describe("keeping and deleting inactive students (ADR-021)", () => {
  let clock: Date;
  let deps: StudentAccountDeps & { gateway: InMemoryAuthGateway };
  let erased: string[];

  beforeEach(() => {
    clock = new Date("2025-12-01T12:00:00Z");
    erased = [];
    deps = {
      repos: createInMemoryIdentityRepositories({ now: () => clock }),
      hasher: fakeHasher,
      gateway: new InMemoryAuthGateway(),
      now: () => clock,
      eraseStudentData: [async (id) => void erased.push(id)],
    };
  });

  const create = (username: string) =>
    createStudentAccount(
      parent,
      { username, displayName: username, pin: "2749" },
      deps,
    );

  it("counts a student's sign-in as activity", async () => {
    const { id } = await create("alex_8");
    clock = new Date("2026-06-01T08:00:00Z");
    await signInStudent({ username: "alex_8", pin: "2749" }, deps);
    expect((await deps.repos.studentProfiles.getById(id))?.activeAt).toEqual(
      clock,
    );
  });

  it("lets only a linked parent keep an account", async () => {
    const { id } = await create("alex_8");
    clock = new Date("2026-11-15T08:00:00Z");
    await expect(
      keepStudentAccount(otherParent, id, deps),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      keepStudentAccount({ uid: id, role: "student" }, id, deps),
    ).rejects.toBeInstanceOf(StudentAccountError);
    expect(await keepStudentAccount(parent, id, deps)).toEqual({
      deleteOn: new Date("2027-11-15T08:00:00Z"),
    });
    expect((await deps.repos.studentProfiles.getById(id))?.activeAt).toEqual(
      clock,
    );
  });

  it("deletes only students inactive for 12 months, with all their data", async () => {
    const idle = await create("idle_one");
    const kept = await create("kept_one");
    clock = new Date("2026-11-20T09:00:00Z");
    await keepStudentAccount(parent, kept.id, deps);
    clock = new Date("2026-12-02T12:00:00Z");

    expect(await deleteInactiveStudents(deps, { dryRun: true })).toEqual({
      due: 1,
      deleted: 0,
    });
    expect(await deps.repos.studentProfiles.getById(idle.id)).not.toBeNull();

    expect(await deleteInactiveStudents(deps)).toEqual({ due: 1, deleted: 1 });
    expect(await deps.repos.studentProfiles.getById(idle.id)).toBeNull();
    expect(deps.gateway.accounts.has(idle.id)).toBe(false);
    expect(erased).toEqual([idle.id]);
    expect(await deps.repos.studentProfiles.getById(kept.id)).not.toBeNull();
    // A second run finds nothing more.
    expect(await deleteInactiveStudents(deps)).toEqual({ due: 0, deleted: 0 });
  });

  it("does not delete a student at exactly 12 months, only after", async () => {
    await create("alex_8");
    clock = new Date("2026-12-01T12:00:00Z");
    expect(await deleteInactiveStudents(deps)).toEqual({ due: 0, deleted: 0 });
  });
});
