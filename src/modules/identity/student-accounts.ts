import { z } from "zod";

import { displayName, username, type StudentProfile } from "./model";
import { decideAttempt, pinSchema, type PinHasher } from "./pin";
import type { IdentityRepositories } from "./repositories";
import { inactiveBefore, retentionStatus } from "./retention";
import {
  canAccessStudent,
  verifyRecentSignIn,
  type AuthGateway,
  type SessionUser,
} from "./session";

/**
 * Student accounts with username and PIN (ADR-001, ADR-008).
 * Parents create and manage them; students sign in with a custom token.
 */

export interface StudentAccountDeps {
  repos: IdentityRepositories;
  hasher: PinHasher;
  gateway: AuthGateway;
  now?: () => Date;
  /**
   * Erase a student's data held by other modules (e.g. practice
   * evidence). Run when the student's account is deleted.
   */
  eraseStudentData?: readonly ((studentId: string) => Promise<void>)[];
  /** Erase a parent's own data, when they delete their account. */
  eraseParentData?: readonly ((parentUid: string) => Promise<void>)[];
  /**
   * Read a student's data held by other modules, for a parent's data
   * export (right of access). Each returns named sections.
   */
  exportStudentData?: readonly StudentDataExporter[];
}

export type StudentDataExporter = (
  studentId: string,
  now: Date,
) => Promise<Record<string, unknown>>;

/** Version of the export's layout, so later changes can be told apart. */
export const studentExportFormat = "year8-student-export/1";

export interface StudentDataExport {
  format: typeof studentExportFormat;
  exportedAt: Date;
  student: StudentProfile;
  notIncluded: string[];
  [section: string]: unknown;
}

export type StudentAccountErrorCode =
  | "invalid_input"
  | "invalid_credentials"
  | "locked"
  | "forbidden"
  | "not_found";

export class StudentAccountError extends Error {
  override readonly name = "StudentAccountError";

  constructor(
    readonly code: StudentAccountErrorCode,
    readonly details: {
      fields?: Record<string, string>;
      lockedUntil?: Date;
    } = {},
  ) {
    super(`Student account error: ${code}`);
  }
}

function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "input");
    fields[field] ??= issue.message;
  }
  throw new StudentAccountError("invalid_input", { fields });
}

function requireParent(user: SessionUser | null) {
  if (user?.role !== "parent") throw new StudentAccountError("forbidden");
  return user;
}

const newStudentInput = z.object({ username, displayName, pin: pinSchema });

/** A parent creates a student, linked to them, with a hashed PIN. */
export async function createStudentAccount(
  parent: SessionUser | null,
  input: unknown,
  { repos, hasher }: StudentAccountDeps,
): Promise<StudentProfile> {
  const { uid } = requireParent(parent);
  const data = parseOrThrow(newStudentInput, input);
  const pinHash = await hasher.hash(data.pin);
  const profile = await repos.studentProfiles.create({
    username: data.username,
    displayName: data.displayName,
    parentUid: uid,
  });
  await repos.studentCredentials.setPin(profile.id, pinHash);
  return profile;
}

/** A linked parent sets a new PIN; the student is signed out everywhere. */
export async function resetStudentPin(
  parent: SessionUser | null,
  studentId: string,
  input: unknown,
  { repos, hasher, gateway }: StudentAccountDeps,
): Promise<void> {
  const user = requireParent(parent);
  const { pin } = parseOrThrow(z.object({ pin: pinSchema }), input);
  // Unlinked and unknown students look the same: nothing is revealed.
  if (!(await canAccessStudent(user, studentId, repos.parentStudentLinks))) {
    throw new StudentAccountError("not_found");
  }
  await repos.studentCredentials.setPin(studentId, await hasher.hash(pin));
  await gateway.revokeSessions(studentId);
}

const deleteStudentInput = z.object({
  confirmUsername: z.string().max(64),
});

/**
 * A linked parent deletes a student and all their data. The parent
 * types the student's username to confirm. Steps run in an order that
 * can be retried after a failure: the parent link, which proves the
 * parent's right to do this, is deleted last.
 */
export async function deleteStudentAccount(
  parent: SessionUser | null,
  studentId: string,
  input: unknown,
  { repos, gateway, eraseStudentData = [] }: StudentAccountDeps,
): Promise<void> {
  const user = requireParent(parent);
  const { confirmUsername } = parseOrThrow(deleteStudentInput, input);
  if (!(await canAccessStudent(user, studentId, repos.parentStudentLinks))) {
    throw new StudentAccountError("not_found");
  }
  const profile = await repos.studentProfiles.getById(studentId);
  if (profile && profile.username !== confirmUsername.trim().toLowerCase()) {
    throw new StudentAccountError("invalid_input", {
      fields: { confirmUsername: "does not match the username" },
    });
  }
  // 1. Sign-in stops at once: the account and its sessions are gone.
  await gateway.deleteUser(studentId);
  // 2. Learning data in other modules.
  for (const erase of eraseStudentData) await erase(studentId);
  // 3. Profile, username, PIN and finally the parent link.
  await repos.studentProfiles.delete(studentId);
}

/**
 * Everything the app holds about a student, for their linked parent to
 * download (UK GDPR right of access). The PIN hash and sign-in
 * throttling are left out: they are security data, not about learning,
 * and a hash could help someone guess the PIN.
 */
export async function exportStudentAccountData(
  parent: SessionUser | null,
  studentId: string,
  { repos, now = () => new Date(), exportStudentData = [] }: StudentAccountDeps,
): Promise<StudentDataExport> {
  const user = requireParent(parent);
  if (!(await canAccessStudent(user, studentId, repos.parentStudentLinks))) {
    throw new StudentAccountError("not_found");
  }
  const student = await repos.studentProfiles.getById(studentId);
  if (!student) throw new StudentAccountError("not_found");
  const at = now();
  const sections = await Promise.all(
    exportStudentData.map((read) => read(studentId, at)),
  );
  return {
    ...Object.assign({}, ...sections),
    format: studentExportFormat,
    exportedAt: at,
    student,
    notIncluded: [
      "The PIN, which is stored only as a hash, and sign-in lockouts: security data.",
      "Rate-limit counters: kept per device (a hash of the IP address), not per student, and they expire.",
    ],
  };
}

const deleteParentInput = z.object({ idToken: z.string() });

/**
 * A parent deletes their own account, and with it every student linked
 * to them and all those students' data. The parent proves it is them by
 * signing in again just before (a fresh ID token for the same account).
 * Each student goes first, in the same retryable order as
 * deleteStudentAccount; the parent's own sign-in account goes last, so
 * after a failure part-way the parent can sign in and try again.
 */
export async function deleteParentAccount(
  parent: SessionUser | null,
  input: unknown,
  {
    repos,
    gateway,
    now = () => new Date(),
    eraseStudentData = [],
    eraseParentData = [],
  }: StudentAccountDeps,
): Promise<{ studentsDeleted: number }> {
  const user = requireParent(parent);
  const { idToken } = parseOrThrow(deleteParentInput, input);
  await verifyRecentSignIn(gateway, idToken, user.uid, now());
  const links = await repos.parentStudentLinks.listForParent(user.uid);
  for (const { studentId } of links) {
    await gateway.deleteUser(studentId);
    for (const erase of eraseStudentData) await erase(studentId);
    await repos.studentProfiles.delete(studentId);
  }
  for (const erase of eraseParentData) await erase(user.uid);
  await gateway.deleteUser(user.uid);
  return { studentsDeleted: links.length };
}

/**
 * A linked parent keeps a student's account for 12 more months, after
 * being warned that it will be deleted (ADR-021).
 */
export async function keepStudentAccount(
  parent: SessionUser | null,
  studentId: string,
  { repos, now = () => new Date() }: Pick<StudentAccountDeps, "repos" | "now">,
): Promise<{ deleteOn: Date }> {
  const user = requireParent(parent);
  if (!(await canAccessStudent(user, studentId, repos.parentStudentLinks))) {
    throw new StudentAccountError("not_found");
  }
  const at = now();
  await repos.studentProfiles.markActive(studentId, at);
  return { deleteOn: retentionStatus(at, at).deleteOn };
}

/** Largest number of students one run of the retention job deletes. */
export const retentionBatchSize = 200;

/**
 * Deletes every student inactive for 12 months, with all their data, in
 * the same retryable order as deleteStudentAccount (ADR-021). Run daily
 * by scripts/student-retention-job.ts, never from a request. Each student
 * is read again just before deletion, so one kept meanwhile survives.
 * With dryRun, nothing is deleted.
 */
export async function deleteInactiveStudents(
  {
    repos,
    gateway,
    now = () => new Date(),
    eraseStudentData = [],
  }: Pick<StudentAccountDeps, "repos" | "gateway" | "now" | "eraseStudentData">,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<{ due: number; deleted: number }> {
  const before = inactiveBefore(now());
  const due = await repos.studentProfiles.listInactiveSince(
    before,
    retentionBatchSize,
  );
  let deleted = 0;
  for (const { id } of due) {
    const current = await repos.studentProfiles.getById(id);
    if (!current || current.activeAt >= before) continue;
    if (dryRun) continue;
    await gateway.deleteUser(id);
    for (const erase of eraseStudentData) await erase(id);
    await repos.studentProfiles.delete(id);
    deleted += 1;
  }
  return { due: due.length, deleted };
}

/** Students linked to this parent, in display-name order. */
export async function listParentStudents(
  parent: SessionUser | null,
  { repos }: Pick<StudentAccountDeps, "repos">,
): Promise<StudentProfile[]> {
  const { uid } = requireParent(parent);
  const links = await repos.parentStudentLinks.listForParent(uid);
  const profiles = await Promise.all(
    links.map((link) => repos.studentProfiles.getById(link.studentId)),
  );
  return profiles
    .filter((profile): profile is StudentProfile => profile !== null)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

const signInInput = z.object({
  username: z.string().max(64),
  pin: z.string().max(16),
});

// A real hash to check against when the username is unknown.
const dummyHashes = new WeakMap<PinHasher, Promise<string>>();
function dummyHashFor(hasher: PinHasher) {
  let hash = dummyHashes.get(hasher);
  if (!hash) {
    hash = hasher.hash("2749");
    dummyHashes.set(hasher, hash);
  }
  return hash;
}

/**
 * Checks a username and PIN. Every attempt is counted before the PIN is
 * checked. Unknown usernames take as long as known ones and give the same
 * error, so usernames cannot be discovered by timing.
 * @returns a custom token for the browser to sign in with.
 */
export async function signInStudent(
  input: unknown,
  { repos, hasher, gateway, now = () => new Date() }: StudentAccountDeps,
): Promise<{ customToken: string; studentId: string }> {
  const parsed = signInInput.safeParse(input);
  if (!parsed.success) throw new StudentAccountError("invalid_credentials");
  const { pin } = parsed.data;

  const profile = await repos.studentProfiles.getByUsername(
    parsed.data.username,
  );
  const reservation = profile
    ? await repos.studentCredentials.reserveAttempt(profile.id, (state) =>
        decideAttempt(state, now()),
      )
    : null;

  if (reservation && !reservation.allowed) {
    throw new StudentAccountError("locked", {
      lockedUntil: reservation.lockedUntil,
    });
  }
  if (!profile || !reservation) {
    await hasher.verify(pin, await dummyHashFor(hasher));
    throw new StudentAccountError("invalid_credentials");
  }
  if (!(await hasher.verify(pin, reservation.pinHash))) {
    throw new StudentAccountError("invalid_credentials");
  }

  await repos.studentCredentials.recordSuccess(profile.id);
  // Signing in keeps the account (ADR-021).
  await repos.studentProfiles.markActive(profile.id, now());
  await gateway.ensureRole(profile.id, "student");
  return {
    customToken: await gateway.createCustomToken(profile.id),
    studentId: profile.id,
  };
}
