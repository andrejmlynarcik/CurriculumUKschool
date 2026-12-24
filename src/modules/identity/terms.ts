/**
 * The terms of use a parent agrees to (`/terms`), and the record that
 * they did.
 *
 * To change the terms in a way that matters to parents: edit the pages,
 * then set a new `version` and an `effectiveFrom` at least 30 days
 * ahead, as the terms promise. Every parent's dashboard then shows a
 * notice until they agree to the new version.
 */
export const currentTerms = {
  /** ISO date the wording was published. */
  version: "2026-12-23",
  /** ISO date it applies from. */
  effectiveFrom: "2026-12-23",
} as const;

export interface TermsAcceptance {
  version: string;
  acceptedAt: Date;
  /**
   * The parent also confirmed, at the same time, that they are an adult
   * with parental responsibility for the children they add (ADR-026).
   * False for agreements recorded before this was asked.
   */
  parentalResponsibility: boolean;
}

/** What the parent ticked, as the browser sends it. */
export interface ParentAgreement {
  termsVersion: string;
  parentalResponsibility: true;
}

export interface TermsAcceptanceRepository {
  /** What the parent last agreed to; null if never recorded. */
  get(parentUid: string): Promise<TermsAcceptance | null>;
  /** Replaces any earlier record. */
  record(parentUid: string, acceptance: TermsAcceptance): Promise<void>;
  /** Removes the record (account deletion). No error if absent. */
  deleteForParent(parentUid: string): Promise<void>;
}

/** Whether a client says the parent agreed to the terms now in force. */
export function agreesToCurrentTerms(termsVersion: unknown): boolean {
  return termsVersion === currentTerms.version;
}

/** Why an agreement can't be recorded; null when it is complete. */
export function agreementProblem(
  fields: Record<string, unknown>,
): "terms_required" | "responsibility_required" | null {
  if (!agreesToCurrentTerms(fields.termsVersion)) return "terms_required";
  return fields.parentalResponsibility === true
    ? null
    : "responsibility_required";
}

export type TermsStatus =
  | "agreed"
  | "never_agreed"
  | "changed"
  /** Agreed to the terms, but not asked about parental responsibility. */
  | "unconfirmed";

export function termsStatus(acceptance: TermsAcceptance | null): TermsStatus {
  if (!acceptance) return "never_agreed";
  if (acceptance.version !== currentTerms.version) return "changed";
  return acceptance.parentalResponsibility ? "agreed" : "unconfirmed";
}
