import { beforeEach, describe, expect, it } from "vitest";

import type { FamilyRepository } from "@/modules/identity/families";

const at = new Date("2026-12-24T09:00:00Z");
const later = new Date("2026-12-25T09:00:00Z");
const email = "a/b+c@example.test";

/** Behaviour every FamilyRepository must have (ADR-027). */
export function describeFamiliesContract(
  name: string,
  setup: () => Promise<FamilyRepository>,
) {
  describe(`${name} families`, () => {
    let families: FamilyRepository;

    beforeEach(async () => {
      families = await setup();
    });

    it("keeps the invitation and check when an invited family signs up", async () => {
      await families.recordCheck(email, "Neighbour", at);
      expect(await families.get(email)).toEqual({
        email,
        invitedAt: at,
        signedUp: null,
        check: { note: "Neighbour", at },
      });
      const signedUp = await families.recordSignUp(email, "p1", later);
      expect(signedUp).toEqual({
        email,
        invitedAt: at,
        signedUp: { uid: "p1", at: later },
        check: { note: "Neighbour", at },
      });
      expect(await families.getByParent("p1")).toEqual(signedUp);
      expect(await families.getByParent("p2")).toBeNull();
      // Again changes nothing.
      expect(await families.recordSignUp(email, "p1", at)).toEqual(signedUp);
    });

    it("records a check of a family that signed up itself", async () => {
      await families.recordSignUp(email, "p1", at);
      expect((await families.get(email))?.check).toBeNull();
      expect(await families.recordCheck(email, "Work", later)).toEqual({
        email,
        invitedAt: null,
        signedUp: { uid: "p1", at },
        check: { note: "Work", at: later },
      });
    });

    it("withdraws only unused invitations", async () => {
      await families.recordCheck(email, "Neighbour", at);
      expect(await families.withdraw(email)).toBe(true);
      expect(await families.withdraw(email)).toBe(false);
      await families.recordSignUp(email, "p1", at);
      expect(await families.withdraw(email)).toBe(false);
      expect(await families.get(email)).not.toBeNull();
    });

    it("lists families by address and deletes one parent's record", async () => {
      await families.recordSignUp("b@example.test", "p2", at);
      await families.recordSignUp("a@example.test", "p1", at);
      const addresses = async () =>
        (await families.list()).map((family) => family.email);
      expect(await addresses()).toEqual(["a@example.test", "b@example.test"]);
      await families.deleteForParent("p1");
      await families.deleteForParent("unknown");
      expect(await addresses()).toEqual(["b@example.test"]);
    });
  });
}
