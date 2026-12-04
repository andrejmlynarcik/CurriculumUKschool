import "server-only";
import { notFound, redirect } from "next/navigation";

import { getIdentityRepositories } from "@/infrastructure/repositories";
import type { StudentProfile } from "@/modules/identity/model";
import {
  canAccessStudent,
  type Role,
  type SessionUser,
} from "@/modules/identity/session";

import { getCurrentUser } from "./index";

/**
 * The data access layer for protected pages. Every protected page calls one
 * of these before reading data, so access is checked next to the data and
 * not only in layouts or navigation. Call inside a <Suspense> boundary.
 */

export const signInPath: Record<Role, string> = {
  parent: "/parent/sign-in",
  student: "/student/sign-in",
};

/** The signed-in user with this role, or a redirect to that role's sign-in. */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (user?.role !== role) redirect(signInPath[role]);
  return user;
}

/**
 * The signed-in user and a student they may see: the student themself or a
 * linked parent. Anything else is a 404, so unlinked IDs reveal nothing.
 * The student ID comes from the URL and is never trusted on its own.
 */
export async function requireStudentAccess(
  studentId: string,
  signInAs: Role,
): Promise<{ user: SessionUser; student: StudentProfile }> {
  const user = await getCurrentUser();
  if (!user) redirect(signInPath[signInAs]);
  const repos = getIdentityRepositories();
  if (!(await canAccessStudent(user, studentId, repos.parentStudentLinks))) {
    notFound();
  }
  const student = await repos.studentProfiles.getById(studentId);
  if (!student) notFound();
  return { user, student };
}
