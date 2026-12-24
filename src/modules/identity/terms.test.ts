import { describe, expect, it } from "vitest";

import { describeTermsAcceptancesContract } from "../../../tests/contracts/terms-acceptances.contract";

import { createInMemoryTermsAcceptances } from "./in-memory-terms";
import {
  agreementProblem,
  agreesToCurrentTerms,
  currentTerms,
  termsStatus,
} from "./terms";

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
    expect(
      termsStatus({
        version: "2020-01-01",
        acceptedAt,
        parentalResponsibility: true,
      }),
    ).toBe("changed");
    expect(
      termsStatus({
        version: currentTerms.version,
        acceptedAt,
        parentalResponsibility: true,
      }),
    ).toBe("agreed");
  });

  it("needs parental responsibility confirmed as well (ADR-026)", () => {
    const acceptedAt = new Date("2026-12-23T09:00:00Z");
    const termsVersion = currentTerms.version;
    expect(
      termsStatus({
        version: termsVersion,
        acceptedAt,
        parentalResponsibility: false,
      }),
    ).toBe("unconfirmed");
    expect(agreementProblem({ parentalResponsibility: true })).toBe(
      "terms_required",
    );
    for (const other of [undefined, false, "true", 1]) {
      expect(
        agreementProblem({ termsVersion, parentalResponsibility: other }),
      ).toBe("responsibility_required");
    }
    expect(
      agreementProblem({ termsVersion, parentalResponsibility: true }),
    ).toBeNull();
  });
});
