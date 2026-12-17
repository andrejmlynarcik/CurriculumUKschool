import { beforeEach, describe, expect, it, vi } from "vitest";

import { UsernameTakenError } from "./errors";
import { InMemoryAuthGateway } from "./in-memory-auth-gateway";
import { createInMemoryIdentityRepositories } from "./in-memory-repositories";
import type { PinHasher } from "./pin";
import {
  StudentAccountError,
  createStudentAccount,
  deleteParentAccount,
  deleteStudentAccount,
  exportStudentAccountData,
  listParentStudents,
  resetStudentPin,
  signInStudent,
  type StudentAccountDeps,
} from "./student-accounts";

// Fast, recognisable stand-in for scrypt.
const fakeHasher: PinHasher = {
  hash: async (pin) => `hashed:${pin}`,
  verify: async (pin, hash) => hash === `hashed:${pin}`,
};

const parent = { uid: "parent-1", role: "parent" } as const;
const otherParent = { uid: "parent-2", role: "parent" } as const;
const newStudent = { username: "Alex_8", displayName: "Alex", pin: "2749" };

let deps: StudentAccountDeps & { gateway: InMemoryAuthGateway };
let clock: Date;

beforeEach(() => {
  clock = new Date("2026-12-04T12:00:00Z");
  deps = {
    repos: createInMemoryIdentityRepositories(),
    hasher: fakeHasher,
    gateway: new InMemoryAuthGateway(),
    now: () => clock,
  };
});

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(StudentAccountError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe("createStudentAccount", () => {
  it("creates a linked student and stores only a PIN hash", async () => {
    const hash = vi.spyOn(fakeHasher, "hash");
    const profile = await createStudentAccount(parent, newStudent, deps);

    expect(profile).toMatchObject({ username: "alex_8", displayName: "Alex" });
    expect(hash).toHaveBeenCalledWith("2749");
    expect(
      await deps.repos.parentStudentLinks.isLinked(parent.uid, profile.id),
    ).toBe(true);
    expect(
      await deps.repos.studentCredentials.reserveAttempt(profile.id, () => ({
        allowed: true,
        next: { failedAttempts: 0, lockedUntil: null, lockouts: 0 },
      })),
    ).toEqual({ allowed: true, pinHash: "hashed:2749" });
  });

  it("only lets parents create students", async () => {
    await expectCode(
      createStudentAccount({ uid: "s", role: "student" }, newStudent, deps),
      "forbidden",
    );
    await expectCode(createStudentAccount(null, newStudent, deps), "forbidden");
  });

  it("reports invalid fields without saving anything", async () => {
    const attempt = createStudentAccount(
      parent,
      { username: "a", displayName: "", pin: "1234" },
      deps,
    );

    await expectCode(attempt, "invalid_input");
    await expect(attempt).rejects.toMatchObject({
      details: {
        fields: {
          username: expect.any(String) as unknown,
          displayName: expect.any(String) as unknown,
          pin: "is too easy to guess",
        },
      },
    });
    expect(await listParentStudents(parent, deps)).toEqual([]);
  });

  it("refuses a taken username", async () => {
    await createStudentAccount(parent, newStudent, deps);

    await expect(
      createStudentAccount(otherParent, newStudent, deps),
    ).rejects.toBeInstanceOf(UsernameTakenError);
  });
});

describe("listParentStudents", () => {
  it("lists only the parent's own students", async () => {
    await createStudentAccount(parent, newStudent, deps);
    await createStudentAccount(
      otherParent,
      { username: "sam_8", displayName: "Sam", pin: "5081" },
      deps,
    );

    expect(
      (await listParentStudents(parent, deps)).map((s) => s.displayName),
    ).toEqual(["Alex"]);
  });
});

describe("signInStudent", () => {
  beforeEach(async () => {
    await createStudentAccount(parent, newStudent, deps);
  });

  it("returns a custom token and gives the account the student role", async () => {
    const result = await signInStudent(
      { username: "ALEX_8", pin: "2749" },
      deps,
    );

    expect(result.customToken).toBe(`custom:${result.studentId}`);
    expect(deps.gateway.accounts.get(result.studentId)?.role).toBe("student");
  });

  it("gives the same error for a wrong PIN and an unknown username", async () => {
    await expectCode(
      signInStudent({ username: "alex_8", pin: "9999" }, deps),
      "invalid_credentials",
    );
    await expectCode(
      signInStudent({ username: "nobody", pin: "2749" }, deps),
      "invalid_credentials",
    );
    await expectCode(signInStudent({}, deps), "invalid_credentials");
  });

  it("still checks a PIN when the username is unknown (no timing hint)", async () => {
    const verify = vi.spyOn(fakeHasher, "verify");

    await expectCode(
      signInStudent({ username: "nobody", pin: "2749" }, deps),
      "invalid_credentials",
    );

    expect(verify).toHaveBeenCalledTimes(1);
  });

  it("locks the account after 5 wrong PINs, even for the right PIN", async () => {
    for (let i = 0; i < 5; i++) {
      await expectCode(
        signInStudent({ username: "alex_8", pin: "9999" }, deps),
        "invalid_credentials",
      );
    }

    const attempt = signInStudent({ username: "alex_8", pin: "2749" }, deps);
    await expectCode(attempt, "locked");
    await expect(attempt).rejects.toMatchObject({
      details: { lockedUntil: new Date("2026-12-04T12:15:00Z") },
    });

    clock = new Date("2026-12-04T12:15:00Z");
    await expect(
      signInStudent({ username: "alex_8", pin: "2749" }, deps),
    ).resolves.toMatchObject({ customToken: expect.any(String) as unknown });
  });

  it("refuses to sign in a student account that has a parent role", async () => {
    const profile = await deps.repos.studentProfiles.getByUsername("alex_8");
    deps.gateway.addAccount(profile!.id, {
      role: "parent",
      signInProvider: "password",
      authTime: clock,
    });

    await expect(
      signInStudent({ username: "alex_8", pin: "2749" }, deps),
    ).rejects.toMatchObject({ code: "role_conflict" });
  });
});

describe("resetStudentPin", () => {
  let studentId: string;
  beforeEach(async () => {
    studentId = (await createStudentAccount(parent, newStudent, deps)).id;
    await signInStudent({ username: "alex_8", pin: "2749" }, deps);
  });

  it("sets a new PIN, clears a lockout and signs the student out", async () => {
    for (let i = 0; i < 5; i++) {
      await signInStudent({ username: "alex_8", pin: "9999" }, deps).catch(
        () => undefined,
      );
    }

    await resetStudentPin(parent, studentId, { pin: "5081" }, deps);

    expect(deps.gateway.accounts.get(studentId)?.revoked).toBe(true);
    await expectCode(
      signInStudent({ username: "alex_8", pin: "2749" }, deps),
      "invalid_credentials",
    );
    await expect(
      signInStudent({ username: "alex_8", pin: "5081" }, deps),
    ).resolves.toBeDefined();
  });

  it("hides students that are not linked to the parent", async () => {
    await expectCode(
      resetStudentPin(otherParent, studentId, { pin: "5081" }, deps),
      "not_found",
    );
    await expectCode(
      resetStudentPin(parent, "missing", { pin: "5081" }, deps),
      "not_found",
    );
  });

  it("validates the new PIN", async () => {
    await expectCode(
      resetStudentPin(parent, studentId, { pin: "0000" }, deps),
      "invalid_input",
    );
  });
});

describe("deleteStudentAccount", () => {
  let studentId: string;
  let erased: string[];
  beforeEach(async () => {
    studentId = (await createStudentAccount(parent, newStudent, deps)).id;
    await signInStudent({ username: "alex_8", pin: "2749" }, deps);
    erased = [];
    deps.eraseStudentData = [async (id) => void erased.push(id)];
  });

  it("deletes the account and all the student's data", async () => {
    await deleteStudentAccount(
      parent,
      studentId,
      { confirmUsername: " Alex_8 " },
      deps,
    );

    expect(deps.gateway.accounts.has(studentId)).toBe(false);
    expect(erased).toEqual([studentId]);
    expect(await deps.repos.studentProfiles.getById(studentId)).toBeNull();
    expect(await listParentStudents(parent, deps)).toEqual([]);
    await expectCode(
      signInStudent({ username: "alex_8", pin: "2749" }, deps),
      "invalid_credentials",
    );
  });

  it("needs the student's username typed to confirm", async () => {
    await expectCode(
      deleteStudentAccount(
        parent,
        studentId,
        { confirmUsername: "alex" },
        deps,
      ),
      "invalid_input",
    );
    expect(deps.gateway.accounts.has(studentId)).toBe(true);
    expect(erased).toEqual([]);
    expect(await deps.repos.studentProfiles.getById(studentId)).not.toBeNull();
  });

  it("is only for the student's own parent", async () => {
    await expectCode(
      deleteStudentAccount(
        otherParent,
        studentId,
        { confirmUsername: "alex_8" },
        deps,
      ),
      "not_found",
    );
    await expectCode(
      deleteStudentAccount(
        { uid: studentId, role: "student" },
        studentId,
        { confirmUsername: "alex_8" },
        deps,
      ),
      "forbidden",
    );
    expect(await deps.repos.studentProfiles.getById(studentId)).not.toBeNull();
  });

  it("can be retried after a failure part-way", async () => {
    deps.eraseStudentData = [
      async () => {
        throw new Error("Firestore unavailable");
      },
    ];
    await expect(
      deleteStudentAccount(
        parent,
        studentId,
        { confirmUsername: "alex_8" },
        deps,
      ),
    ).rejects.toThrow("Firestore unavailable");
    // The link remains, so the parent can try again.
    expect(await listParentStudents(parent, deps)).toHaveLength(1);

    deps.eraseStudentData = [async (id) => void erased.push(id)];
    await deleteStudentAccount(
      parent,
      studentId,
      { confirmUsername: "alex_8" },
      deps,
    );
    expect(erased).toEqual([studentId]);
    expect(await listParentStudents(parent, deps)).toEqual([]);
  });
});

describe("exportStudentAccountData", () => {
  let studentId: string;
  beforeEach(async () => {
    studentId = (await createStudentAccount(parent, newStudent, deps)).id;
  });

  it("gives the linked parent the profile and every module's sections", async () => {
    const asked: [string, Date][] = [];
    deps.exportStudentData = [
      async (id, at) => {
        asked.push([id, at]);
        return { practiceAttempts: [{ questionId: "ALG-001-Q001" }] };
      },
      async () => ({ examSchedules: [] }),
    ];

    const data = await exportStudentAccountData(parent, studentId, deps);

    expect(asked).toEqual([[studentId, clock]]);
    expect(data).toMatchObject({
      format: "year8-student-export/1",
      exportedAt: clock,
      student: { id: studentId, username: "alex_8", displayName: "Alex" },
      practiceAttempts: [{ questionId: "ALG-001-Q001" }],
      examSchedules: [],
    });
    expect(data.notIncluded.join(" ")).toContain("PIN");
  });

  it("never includes the PIN hash", async () => {
    const data = await exportStudentAccountData(parent, studentId, deps);
    expect(JSON.stringify(data)).not.toContain("hashed:2749");
  });

  it("cannot be overwritten by a module's section names", async () => {
    deps.exportStudentData = [
      async () => ({ student: { id: "someone-else" }, format: "other" }),
    ];
    const data = await exportStudentAccountData(parent, studentId, deps);
    expect(data.student.id).toBe(studentId);
    expect(data.format).toBe("year8-student-export/1");
  });

  it("is only for the student's own parent", async () => {
    await expectCode(
      exportStudentAccountData(otherParent, studentId, deps),
      "not_found",
    );
    await expectCode(
      exportStudentAccountData(
        { uid: studentId, role: "student" },
        studentId,
        deps,
      ),
      "forbidden",
    );
    await expectCode(
      exportStudentAccountData(null, studentId, deps),
      "forbidden",
    );
  });
});

describe("deleteParentAccount", () => {
  let erased: string[];
  let studentIds: string[];
  beforeEach(async () => {
    // The parent has just signed in again: the ID token is their UID.
    deps.gateway.addAccount(parent.uid, {
      role: "parent",
      signInProvider: "password",
      authTime: clock,
    });
    deps.gateway.addAccount(otherParent.uid, {
      role: "parent",
      signInProvider: "password",
      authTime: clock,
    });
    studentIds = [
      (await createStudentAccount(parent, newStudent, deps)).id,
      (
        await createStudentAccount(
          parent,
          { username: "sam_8", displayName: "Sam", pin: "5081" },
          deps,
        )
      ).id,
    ];
    await signInStudent({ username: "alex_8", pin: "2749" }, deps);
    erased = [];
    deps.eraseStudentData = [async (id) => void erased.push(id)];
  });

  it("deletes the parent, every linked student and their data", async () => {
    const other = await createStudentAccount(
      otherParent,
      { username: "kim_8", displayName: "Kim", pin: "3816" },
      deps,
    );

    expect(
      await deleteParentAccount(parent, { idToken: parent.uid }, deps),
    ).toEqual({ studentsDeleted: 2 });

    expect(deps.gateway.accounts.has(parent.uid)).toBe(false);
    expect(erased.sort()).toEqual([...studentIds].sort());
    for (const id of studentIds) {
      expect(deps.gateway.accounts.has(id)).toBe(false);
      expect(await deps.repos.studentProfiles.getById(id)).toBeNull();
    }
    await expectCode(
      signInStudent({ username: "alex_8", pin: "2749" }, deps),
      "invalid_credentials",
    );
    // Another family is untouched.
    expect(await deps.repos.studentProfiles.getById(other.id)).not.toBeNull();
    expect(deps.gateway.accounts.has(otherParent.uid)).toBe(true);
  });

  it("needs the parent to have just signed in again", async () => {
    clock = new Date(clock.getTime() + 6 * 60_000);
    await expect(
      deleteParentAccount(parent, { idToken: parent.uid }, deps),
    ).rejects.toMatchObject({ code: "stale_sign_in" });
    expect(deps.gateway.accounts.has(parent.uid)).toBe(true);
    expect(erased).toEqual([]);
  });

  it("refuses a sign-in for a different account", async () => {
    await expect(
      deleteParentAccount(parent, { idToken: otherParent.uid }, deps),
    ).rejects.toMatchObject({ code: "invalid_token" });
    await expect(
      deleteParentAccount(parent, { idToken: "" }, deps),
    ).rejects.toMatchObject({ code: "invalid_token" });
    await expectCode(deleteParentAccount(parent, {}, deps), "invalid_input");
    expect(deps.gateway.accounts.has(parent.uid)).toBe(true);
    expect(erased).toEqual([]);
  });

  it("is only for parents", async () => {
    await expectCode(
      deleteParentAccount(
        { uid: studentIds[0] ?? "", role: "student" },
        { idToken: studentIds[0] },
        deps,
      ),
      "forbidden",
    );
    await expectCode(deleteParentAccount(null, {}, deps), "forbidden");
  });

  it("can be retried after a failure part-way", async () => {
    deps.eraseStudentData = [
      async () => {
        throw new Error("Firestore unavailable");
      },
    ];
    await expect(
      deleteParentAccount(parent, { idToken: parent.uid }, deps),
    ).rejects.toThrow("Firestore unavailable");
    // The parent can still sign in, so they can try again.
    expect(deps.gateway.accounts.has(parent.uid)).toBe(true);
    expect(await listParentStudents(parent, deps)).toHaveLength(2);

    deps.eraseStudentData = [async (id) => void erased.push(id)];
    expect(
      await deleteParentAccount(parent, { idToken: parent.uid }, deps),
    ).toEqual({ studentsDeleted: 2 });
    expect(deps.gateway.accounts.has(parent.uid)).toBe(false);
  });
});
