import { describe, expect, it } from "vitest";

import { describeFamiliesContract } from "../../../tests/contracts/families.contract";

import { ensureFamily, mayAddStudents, type Family } from "./families";
import { InMemoryAuthGateway } from "./in-memory-auth-gateway";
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
