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

export type TermsStatus = "agreed" | "never_agreed" | "changed";

export function termsStatus(acceptance: TermsAcceptance | null): TermsStatus {
  if (!acceptance) return "never_agreed";
  return acceptance.version === currentTerms.version ? "agreed" : "changed";
}
