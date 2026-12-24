import { describe, expect, it } from "vitest";

import { describeFamiliesContract } from "../../../tests/contracts/families.contract";

import {
  deleteUnusedFamilies,
  ensureFamily,
  mayAddStudents,
  type Family,
} from "./families";
import { InMemoryAuthGateway } from "./in-memory-auth-gateway";
import type { Role } from "./session";
import { createInMemoryFamilies } from "./in-memory-families";

describeFamiliesContract("In-memory", async () => createInMemoryFamilies());

const at = new Date("2026-12-24T09:00:00Z");
const family: Family = {
  email: "a@example.test",
  invitedAt: null,
  signedUp: { uid: "p1", at },
  check: null,
};

describe("mayAddStudents", () => {
  it("needs the admin's check or a place on the old invited list", () => {
    const admin = { alreadyInvited: [], hasAdmin: true };
    expect(mayAddStudents(family, admin)).toBe(false);
    expect(mayAddStudents(null, admin)).toBe(false);
    expect(
      mayAddStudents({ ...family, check: { note: "Work", at } }, admin),
    ).toBe(true);
    expect(
      mayAddStudents(family, { ...admin, alreadyInvited: ["A@example.test"] }),
    ).toBe(true);
  });

  it("keeps an unchecked family waiting if the admin is removed", () => {
    expect(
      mayAddStudents(family, {
        alreadyInvited: ["b@example.test"],
        hasAdmin: false,
      }),
    ).toBe(false);
    // Emulators only: no admin and no list.
    expect(mayAddStudents(null, { alreadyInvited: [], hasAdmin: false })).toBe(
      true,
    );
  });
});

describe("ensureFamily", () => {
  it("records a parent from before ADR-027 once, by their account", async () => {
    const gateway = new InMemoryAuthGateway();
    gateway.addAccount("p1", {
      role: "parent",
      signInProvider: "password",
      authTime: at,
      email: "A@Example.test",
    });
    const deps = { families: createInMemoryFamilies(), gateway };
    expect(await ensureFamily("p1", deps)).toEqual(family);
    expect(await ensureFamily("p1", deps)).toEqual(family);
    expect(await deps.families.list()).toHaveLength(1);
    expect(await ensureFamily("unknown", deps)).toBeNull();
  });

  it("never links an address its owner has not confirmed", async () => {
    const gateway = new InMemoryAuthGateway();
    gateway.addAccount("p2", {
      role: "parent",
      signInProvider: "password",
      authTime: at,
      email: "invited@example.test",
      emailVerified: false,
    });
    const families = createInMemoryFamilies();
    await families.recordCheck("invited@example.test", "Neighbour", at);
    expect(await ensureFamily("p2", { families, gateway })).toBeNull();
    expect((await families.get("invited@example.test"))?.signedUp).toBeNull();
  });
});

describe("deleteUnusedFamilies (ADR-028)", () => {
  const now = new Date("2027-06-01T03:17:00Z");
  const daysAgo = (days: number) =>
    new Date(now.getTime() - days * 24 * 60 * 60_000);

  async function setup() {
    const gateway = new InMemoryAuthGateway();
    const families = createInMemoryFamilies();
    const add = (uid: string, days: number, role?: Role) =>
      gateway.addAccount(uid, {
        ...(role ? { role } : {}),
        signInProvider: "password",
        authTime: daysAgo(days),
        email: `${uid}@example.test`,
      });
    const signUp = (uid: string) =>
      families.recordSignUp(`${uid}@example.test`, uid, daysAgo(200));

    add("waiting-old", 91, "parent");
    await signUp("waiting-old");
    add("waiting-recent", 89, "parent");
    await signUp("waiting-recent");
    add("checked", 300, "parent");
    await signUp("checked");
    await families.recordCheck("checked@example.test", "Work", daysAgo(300));
    add("has-child", 300, "parent");
    await signUp("has-child");
    add("never-confirmed", 91);
    add("admin", 300, "admin");
    gateway.addAccount("student", {
      role: "student",
      signInProvider: "custom",
      authTime: daysAgo(300),
    });
    await families.recordCheck("invited-old@example.test", "x", daysAgo(91));
    await families.recordCheck("invited-new@example.test", "x", daysAgo(89));

    const erased: string[] = [];
    const deps = {
      gateway,
      families,
      links: {
        isLinked: async () => false,
        listForParent: async (parentUid: string) =>
          parentUid === "has-child"
            ? [{ parentUid, studentId: "s1", createdAt: at }]
            : [],
      },
      eraseParentData: [async (uid: string) => void erased.push(uid)],
      now,
    };
    return { deps, erased };
  }

  it("deletes only what nobody used, checked or added a child to", async () => {
    const { deps, erased } = await setup();
    const { gateway, families } = deps;
    const everyone = [...gateway.accounts.keys()];
    const expected = { invitations: 1, accounts: 2 };

    expect(await deleteUnusedFamilies(deps, { dryRun: true })).toEqual(
      expected,
    );
    expect([...gateway.accounts.keys()]).toEqual(everyone);
    expect(await families.list()).toHaveLength(6);

    expect(await deleteUnusedFamilies(deps, { dryRun: false })).toEqual(
      expected,
    );
    expect([...gateway.accounts.keys()]).toEqual(
      everyone.filter(
        (uid) => !["waiting-old", "never-confirmed"].includes(uid),
      ),
    );
    expect(erased).toEqual(["waiting-old", "never-confirmed"]);
    expect((await families.list()).map(({ email }) => email)).toEqual([
      "checked@example.test",
      "has-child@example.test",
      "invited-new@example.test",
      "waiting-recent@example.test",
    ]);
  });
});
