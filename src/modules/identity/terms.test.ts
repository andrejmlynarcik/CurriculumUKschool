import { describe, expect, it } from "vitest";

import { describeTermsAcceptancesContract } from "../../../tests/contracts/terms-acceptances.contract";

import { createInMemoryTermsAcceptances } from "./in-memory-terms";
import { agreesToCurrentTerms, currentTerms, termsStatus } from "./terms";

describeTermsAcceptancesContract("In-memory", async () =>
  createInMemoryTermsAcceptances(),
);

describe("terms of use", () => {
  it("only accepts agreement to the current version", () => {
    expect(agreesToCurrentTerms(currentTerms.version)).toBe(true);
    for (const other of [undefined, true, "2020-01-01", null]) {
      expect(agreesToCurrentTerms(other)).toBe(false);
    }
  });

  it("tells a parent who never agreed from one whose terms changed", () => {
    const acceptedAt = new Date("2026-12-23T09:00:00Z");
    expect(termsStatus(null)).toBe("never_agreed");
    expect(termsStatus({ version: "2020-01-01", acceptedAt })).toBe("changed");
    expect(termsStatus({ version: currentTerms.version, acceptedAt })).toBe(
      "agreed",
    );
  });
});
