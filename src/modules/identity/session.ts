import { z } from "zod";

import { entityId } from "./model";
import type { ParentStudentLinkRepository } from "./repositories";

/**
 * Sessions and roles (ADR-007).
 *
 * Every account carries a `role` custom claim set only by the server.
 * The server keeps the signed-in user in an HttpOnly session cookie
 * created from a fresh Firebase ID token.
 */

export const roles = ["parent", "student", "admin"] as const;
export type Role = (typeof roles)[number];
export const roleSchema = z.enum(roles);

/** The only identity the rest of the app may trust. */
export interface SessionUser {
  uid: string;
  role: Role;
}

/** How long a session lasts before the user must sign in again. */
export const sessionLifetimeMs: Record<Role, number> = {
  parent: 5 * 24 * 60 * 60 * 1000,
  student: 12 * 60 * 60 * 1000,
  admin: 60 * 60 * 1000,
};

/** A session may only be started from a sign-in this recent. */
export const maxSignInAgeMs = 5 * 60 * 1000;

/** Sign-in methods a parent may use (ADR-001: Google may be added later). */
export const parentSignInProviders = ["password"] as const;

export interface VerifiedIdToken {
  uid: string;
  role: Role | undefined;
  signInProvider: string;
  authTime: Date;
  /** The account's email address, if it has one. */
  email?: string;
  /** Whether Firebase has confirmed that the person owns `email`. */
  emailVerified: boolean;
}

/**
 * Who may create a parent account: a fixed list of email addresses
 * (compared case-insensitively), or anyone (local emulators only).
 */
export type ParentSignUpPolicy =
  { kind: "allowlist"; emails: ReadonlySet<string> } | { kind: "anyone" };

export function parentAllowlist(emails: Iterable<string>): ParentSignUpPolicy {
  return {
    kind: "allowlist",
    emails: new Set([...emails].map((email) => email.trim().toLowerCase())),
  };
}

/** Whether this confirmed address is the one admin address (ADR-027). */
export function isAdminEmail(
  adminEmail: string | undefined,
  email: string | undefined,
): boolean {
  return (
    !!adminEmail &&
    !!email &&
    email.trim().toLowerCase() === adminEmail.trim().toLowerCase()
  );
}

/**
 * The role to believe from a verified token or cookie. The admin role
 * counts only while the account's confirmed email address is the one
 * configured, so changing or removing the setting ends admin access at
 * once, whatever the account's claim says (ADR-027).
 */
export function trustedRole(
  claims: { role?: unknown; email?: string; emailVerified: boolean },
  adminEmail: string | undefined,
): Role | undefined {
  const role = roleSchema.safeParse(claims.role);
  if (!role.success) return undefined;
  if (role.data !== "admin") return role.data;
  return claims.emailVerified && isAdminEmail(adminEmail, claims.email)
    ? "admin"
    : undefined;
}

function mayRegisterAsParent(policy: ParentSignUpPolicy, email?: string) {
  if (policy.kind === "anyone") return true;
  return !!email && policy.emails.has(email.trim().toLowerCase());
}

export interface AccountDetails {
  email: string | undefined;
  /** Whether the person has confirmed that they own `email`. */
  emailVerified: boolean;
  createdAt: Date;
}

/** An account with an email address: a parent's, the admin's, or neither yet. */
export interface EmailAccount {
  uid: string;
  role: Role | undefined;
  /** The last sign-in, or the sign-up if there was none. */
  lastActiveAt: Date;
}

/** Firebase Authentication, as the identity module needs it. */
export interface AuthGateway {
  /** Rejects invalid, expired or revoked tokens. */
  verifyIdToken(idToken: string): Promise<VerifiedIdToken>;
  setRole(uid: string, role: Role): Promise<void>;
  createSessionCookie(idToken: string, expiresInMs: number): Promise<string>;
  /** Returns null for invalid, expired or revoked cookies. */
  /**
   * The user behind a session cookie, or null. Revocation (sign-out
   * everywhere, PIN reset) is checked unless `checkRevoked` is false,
   * which saves a Firebase call: use that only for display, never to
   * authorise anything.
   */
  verifySessionCookie(
    cookie: string,
    options?: { checkRevoked?: boolean },
  ): Promise<SessionUser | null>;
  /** The account's details; null if there is no such account. */
  getAccount(uid: string): Promise<AccountDetails | null>;
  /** Every account with an email address. For the daily job only. */
  listEmailAccounts(): Promise<EmailAccount[]>;
  /** Signs the user out everywhere. Ignores unknown users. */
  revokeSessions(uid: string): Promise<void>;
  /** Deletes the account; its sessions stop working. No error if absent. */
  deleteUser(uid: string): Promise<void>;
  /**
   * Creates the account if needed and gives it `role`.
   * @throws AuthError("role_conflict") if it already has another role.
   */
  ensureRole(uid: string, role: Role): Promise<void>;
  /** Short-lived token the browser exchanges for a Firebase sign-in. */
  createCustomToken(uid: string): Promise<string>;
}

export type AuthErrorCode =
  | "invalid_token"
  | "no_role"
  | "stale_sign_in"
  | "role_conflict"
  | "provider_not_allowed"
  | "not_invited"
  | "not_admin"
  | "email_not_verified";

export class AuthError extends Error {
  override readonly name = "AuthError";

  constructor(readonly code: AuthErrorCode) {
    super(`Authentication failed: ${code}`);
  }
}

const idTokenSchema = z.string().min(1).max(8192);

async function verify(gateway: AuthGateway, idToken: unknown) {
  const parsed = idTokenSchema.safeParse(idToken);
  if (!parsed.success) throw new AuthError("invalid_token");
  try {
    return {
      token: parsed.data,
      verified: await gateway.verifyIdToken(parsed.data),
    };
  } catch {
    throw new AuthError("invalid_token");
  }
}

/** Only accounts that sign in with a password may take a role. */
function requirePasswordAccount(verified: VerifiedIdToken) {
  if (
    !(parentSignInProviders as readonly string[]).includes(
      verified.signInProvider,
    )
  ) {
    throw new AuthError("provider_not_allowed");
  }
}

/**
 * Gives the account with the configured admin address the admin role
 * (ADR-027). Never a parent's or student's account: the admin account is
 * separate. The address must be confirmed first.
 */
export async function registerAdmin(
  gateway: AuthGateway,
  idToken: unknown,
  adminEmail: string | undefined,
): Promise<SessionUser> {
  const { verified } = await verify(gateway, idToken);
  if (!isAdminEmail(adminEmail, verified.email)) {
    throw new AuthError("not_admin");
  }
  if (verified.role && verified.role !== "admin") {
    throw new AuthError("role_conflict");
  }
  requirePasswordAccount(verified);
  if (!verified.emailVerified) throw new AuthError("email_not_verified");
  await gateway.setRole(verified.uid, "admin");
  return { uid: verified.uid, role: "admin" };
}

/**
 * Gives a newly signed-up parent account the parent role. Idempotent for
 * parents. Student accounts (signed in with a custom token) can never
 * become parents, and only invited email addresses can sign up, once
 * their owner has confirmed them (ADR-023).
 */
export async function registerParent(
  gateway: AuthGateway,
  idToken: unknown,
  policy: ParentSignUpPolicy,
  adminEmail?: string,
): Promise<SessionUser> {
  const { verified } = await verify(gateway, idToken);
  if (verified.role === "parent") return { uid: verified.uid, role: "parent" };
  // The admin address is for the admin account only (ADR-027).
  if (verified.role || isAdminEmail(adminEmail, verified.email)) {
    throw new AuthError("role_conflict");
  }
  requirePasswordAccount(verified);
  if (!mayRegisterAsParent(policy, verified.email)) {
    throw new AuthError("not_invited");
  }
  if (!verified.emailVerified) throw new AuthError("email_not_verified");
  await gateway.setRole(verified.uid, "parent");
  return { uid: verified.uid, role: "parent" };
}

export interface StartedSession {
  user: SessionUser;
  cookie: string;
  maxAgeSeconds: number;
}

/**
 * Exchanges a fresh ID token for a session cookie. Adults need a
 * confirmed email address, including those who signed up before ADR-023;
 * students have no email address.
 */
export async function startSession(
  gateway: AuthGateway,
  idToken: unknown,
  now: Date = new Date(),
): Promise<StartedSession> {
  const { token, verified } = await verify(gateway, idToken);
  if (!verified.role) throw new AuthError("no_role");
  // Students come in only through the PIN check. A signed-in browser can add
  // a password to its own account with Firebase's public API; accepting it
  // would leave a way in that a PIN reset doesn't close.
  if (verified.role !== "student") requirePasswordAccount(verified);
  else if (verified.signInProvider !== "custom") {
    throw new AuthError("provider_not_allowed");
  }
  if (now.getTime() - verified.authTime.getTime() > maxSignInAgeMs) {
    throw new AuthError("stale_sign_in");
  }
  if (verified.role !== "student" && !verified.emailVerified) {
    throw new AuthError("email_not_verified");
  }
  const lifetime = sessionLifetimeMs[verified.role];
  return {
    user: { uid: verified.uid, role: verified.role },
    cookie: await gateway.createSessionCookie(token, lifetime),
    maxAgeSeconds: lifetime / 1000,
  };
}

/**
 * Proves the signed-in user has just entered their password again, for
 * actions that cannot be undone. The ID token must be for the same
 * account as the session, from a sign-in in the last few minutes.
 */
export async function verifyRecentSignIn(
  gateway: AuthGateway,
  idToken: unknown,
  uid: string,
  now: Date = new Date(),
): Promise<void> {
  const { verified } = await verify(gateway, idToken);
  if (verified.uid !== uid) throw new AuthError("invalid_token");
  if (now.getTime() - verified.authTime.getTime() > maxSignInAgeMs) {
    throw new AuthError("stale_sign_in");
  }
}

/** Parses the claims of a verified token or cookie into a session user. */
export function toSessionUser(claims: {
  uid: unknown;
  role?: unknown;
}): SessionUser | null {
  const uid = entityId.safeParse(claims.uid);
  const role = roleSchema.safeParse(claims.role);
  return uid.success && role.success
    ? { uid: uid.data, role: role.data }
    : null;
}

/**
 * May this user see this student's data? Students: only their own.
 * Parents: only students linked to them. Admins: none (ADR-027). The student ID comes from the
 * request and is never trusted on its own.
 */
export async function canAccessStudent(
  user: SessionUser,
  studentId: string,
  links: ParentStudentLinkRepository,
): Promise<boolean> {
  if (user.role === "student") return user.uid === studentId;
  if (user.role !== "parent") return false;
  return links.isLinked(user.uid, studentId);
}
