import { z } from "zod";

/**
 * Identity entities (docs/ARCHITECTURE.md section 6, ADR-001).
 *
 * Personal data is kept to the minimum: a username and a display name.
 * PIN hashes are stored separately and never leave the server (task 13).
 */

/**
 * Firebase Auth UIDs and generated document IDs. Letters, digits and
 * hyphens only, so `parentUid_studentId` link IDs are unambiguous.
 */
export const entityId = z
  .string()
  .regex(/^[A-Za-z0-9-]{1,128}$/, "must be letters, digits or hyphens");

/** Sign-in username: case-insensitive, stored in lower case. */
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z][a-z0-9_]{2,19}$/,
    "must be 3-20 letters, digits or underscores, starting with a letter",
  );

export const displayName = z.string().trim().min(1).max(40);

export const yearGroup = z.number().int().min(7).max(11);

export const newStudentProfileSchema = z.object({
  username,
  displayName,
  yearGroup: yearGroup.default(8),
  /** The parent creating the profile; a verified link is created with it. */
  parentUid: entityId,
});

export type NewStudentProfile = z.input<typeof newStudentProfileSchema>;

export interface StudentProfile {
  /** Also the student's Firebase Auth UID. */
  id: string;
  username: string;
  displayName: string;
  yearGroup: number;
  createdAt: Date;
  /**
   * When the student last signed in, or a linked parent chose to keep
   * the account; the creation time until then. A student inactive for
   * 12 months is deleted (ADR-021, retention.ts).
   */
  activeAt: Date;
}

export interface ParentStudentLink {
  parentUid: string;
  studentId: string;
  createdAt: Date;
}

/** Document ID of a parent-student link, used by security rules too. */
export function parentStudentLinkId(parentUid: string, studentId: string) {
  return `${entityId.parse(parentUid)}_${entityId.parse(studentId)}`;
}
