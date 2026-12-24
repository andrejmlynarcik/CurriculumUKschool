import { z } from "zod";

import type { ParentStudentLinkRepository } from "./repositories";
import type { AuthGateway } from "./session";

/**
 * Families the admin has invited or that signed up themselves, and the
 * admin's check of each one (ADR-027). Holds the parent's email address
 * and a short note: nothing about any child.
 */
export interface Family {
  /** Lower case. One record per address. */
  email: string;
  /** When the admin invited them; null if they signed up themselves. */
  invitedAt: Date | null;
  /** Their parent account; null until they sign up. */
  signedUp: { uid: string; at: Date } | null;
  /**
   * The admin's record that this person is an adult with parental
   * responsibility, and how they know (ADR-026). Null until made.
   */
  check: { note: string; at: Date } | null;
}

export interface FamilyRepository {
  getByParent(parentUid: string): Promise<Family | null>;
  get(email: string): Promise<Family | null>;
  /** Every family, by email address. */
  list(): Promise<Family[]>;
  /** Records the check; for an unknown address, also invites it. */
  recordCheck(email: string, note: string, at: Date): Promise<Family>;
  /** Links the account to the address, keeping any invitation and check. */
  recordSignUp(email: string, uid: string, at: Date): Promise<Family>;
  /** Deletes an unused invitation. False if they have signed up. */
  withdraw(email: string): Promise<boolean>;
  /** Deletes the record (account deletion). No error if absent. */
  deleteForParent(parentUid: string): Promise<void>;
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const familyNoteMaxLength = 200;

export const familyCheckSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .pipe(z.email("Enter a valid email address.")),
    note: z
      .string()
      .trim()
      .min(1, "Say how you know them.")
      .max(familyNoteMaxLength, "Keep it under 200 characters."),
    checked: z.literal(true, "Tick the box once you have checked."),
  })
  .strict();

/** Who counts as checked besides families the admin has checked. */
export interface FamilyPolicy {
  /** The invited list used before ADR-027: already allowed. */
  alreadyInvited: readonly string[];
  /** Whether there is an admin to check families. */
  hasAdmin: boolean;
}

/**
 * Whether the parent may add a child. Without an admin or a list (local
 * emulators only), everyone may.
 */
export function mayAddStudents(
  family: Family | null,
  policy: FamilyPolicy,
): boolean {
  if (!policy.hasAdmin && policy.alreadyInvited.length === 0) return true;
  if (!family) return false;
  return (
    family.check !== null ||
    policy.alreadyInvited.some(
      (email) => normaliseEmail(email) === family.email,
    )
  );
}

/**
 * The parent's family record. Creates it from their account if missing:
 * at sign-up, and for parents who signed up before ADR-027.
 */
export async function ensureFamily(
  parentUid: string,
  deps: { families: FamilyRepository; gateway: AuthGateway },
): Promise<Family | null> {
  const known = await deps.families.getByParent(parentUid);
  if (known) return known;
  const account = await deps.gateway.getAccount(parentUid);
  // An address counts only once its owner has confirmed it: it may be one
  // the admin invited.
  if (!account?.email || !account.emailVerified) return null;
  return deps.families.recordSignUp(
    normaliseEmail(account.email),
    parentUid,
    account.createdAt,
  );
}

export type RemoveFamilyResult =
  "withdrawn" | "declined" | "not_found" | "in_use";

/**
 * The admin withdraws an unused invitation, or declines a family that
 * signed up and was never allowed to add a child: that deletes the
 * parent's account. Never touches a family with a check or a student.
 */
export async function removeFamily(
  email: string,
  deps: {
    families: FamilyRepository;
    gateway: AuthGateway;
    links: ParentStudentLinkRepository;
    policy: FamilyPolicy;
    /** Erase the parent's other records, such as the terms. */
    eraseParentData: readonly ((parentUid: string) => Promise<void>)[];
  },
): Promise<RemoveFamilyResult> {
  const family = await deps.families.get(normaliseEmail(email));
  if (!family) return "not_found";
  if (!family.signedUp) {
    return (await deps.families.withdraw(family.email))
      ? "withdrawn"
      : "in_use";
  }
  const { uid } = family.signedUp;
  if (
    mayAddStudents(family, deps.policy) ||
    (await deps.links.listForParent(uid)).length > 0
  ) {
    return "in_use";
  }
  // The family record goes last, so a failure part-way can be retried.
  await deps.gateway.deleteUser(uid);
  for (const erase of deps.eraseParentData) await erase(uid);
  await deps.families.deleteForParent(uid);
  return "declined";
}
