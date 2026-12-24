import { beforeEach, describe, expect, it } from "vitest";

import type { TermsAcceptanceRepository } from "@/modules/identity/terms";

const acceptedAt = new Date("2026-12-23T09:00:00Z");

/** Behaviour every TermsAcceptanceRepository must have. */
export function describeTermsAcceptancesContract(
  name: string,
  setup: () => Promise<TermsAcceptanceRepository>,
) {
  describe(`${name} terms acceptances`, () => {
    let terms: TermsAcceptanceRepository;

    beforeEach(async () => {
      terms = await setup();
    });

    it("keeps each parent's latest agreement", async () => {
      expect(await terms.get("parent-1")).toBeNull();
      await terms.record("parent-1", {
        version: "2026-01-01",
        acceptedAt,
        parentalResponsibility: false,
      });
      const later = new Date("2027-01-01T09:00:00Z");
      await terms.record("parent-1", {
        version: "2026-12-23",
        acceptedAt: later,
        parentalResponsibility: true,
      });
      expect(await terms.get("parent-1")).toEqual({
        version: "2026-12-23",
        acceptedAt: later,
        parentalResponsibility: true,
      });
      expect(await terms.get("parent-2")).toBeNull();
    });

    it("forgets only the deleted parent", async () => {
      await terms.record("parent-1", {
        version: "2026-12-23",
        acceptedAt,
        parentalResponsibility: true,
      });
      await terms.record("parent-2", {
        version: "2026-12-23",
        acceptedAt,
        parentalResponsibility: true,
      });
      await terms.deleteForParent("parent-1");
      await terms.deleteForParent("unknown");
      expect(await terms.get("parent-1")).toBeNull();
      expect(await terms.get("parent-2")).not.toBeNull();
    });
  });
}
