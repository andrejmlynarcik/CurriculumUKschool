import "server-only";
import { NextResponse, type NextRequest } from "next/server";

import type { PinHasher } from "@/modules/identity/pin";
import type { IdentityRepositories } from "@/modules/identity/repositories";
import type { AuthGateway } from "@/modules/identity/session";
import {
  createStudentAccount,
  deleteParentAccount,
  deleteStudentAccount,
  exportStudentAccountData,
  keepStudentAccount,
  resetStudentPin,
  type StudentDataExporter,
  signInStudent,
} from "@/modules/identity/student-accounts";

import { rateLimits } from "@/modules/identity/rate-limit";

import {
  error,
  guarded,
  limitClient,
  readJson,
  sessionCookieName,
  sessionUserFrom,
  type RateLimitOptions,
} from "./route-handlers";

export interface StudentRouteOptions extends RateLimitOptions {
  gateway: () => AuthGateway | null;
  repos: () => IdentityRepositories;
  hasher: () => PinHasher;
  now?: () => Date;
  /** Whether the admin's check lets this parent add a child (ADR-027). */
  mayAddStudents: (parentUid: string, gateway: AuthGateway) => Promise<boolean>;
  /** Erasers for a student's data in other modules. */
  eraseStudentData?: () => readonly ((studentId: string) => Promise<void>)[];
  /** Erasers for a parent's own data in other stores. */
  eraseParentData?: () => readonly ((parentUid: string) => Promise<void>)[];
  /** Readers for a student's data in other modules, for exports. */
  exportStudentData?: () => readonly StudentDataExporter[];
}

/** Route handlers for student sign-in and parent-managed students. */
export function createStudentRoutes(options: StudentRouteOptions) {
  const deps = (gateway: AuthGateway) => ({
    gateway,
    repos: options.repos(),
    hasher: options.hasher(),
    now: options.now,
    eraseStudentData: options.eraseStudentData?.() ?? [],
    eraseParentData: options.eraseParentData?.() ?? [],
    exportStudentData: options.exportStudentData?.() ?? [],
  });

  return {
    /** POST /api/v1/auth/student-sign-in — { username, pin } → custom token. */
    signIn: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        await limitClient(request, options, rateLimits.studentSignIn);
        const { customToken } = await signInStudent(
          await readJson(request),
          deps(gateway),
        );
        return NextResponse.json({ customToken });
      }),

    /** POST /api/v1/parent/students — { username, displayName, pin }. */
    createStudent: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const parent = await sessionUserFrom(request, gateway);
        if (!parent) return error(401, "signed_out");
        await limitClient(request, options, rateLimits.studentAccountChanges);
        if (
          parent.role === "parent" &&
          !(await options.mayAddStudents(parent.uid, gateway))
        ) {
          return error(403, "awaiting_check");
        }
        const student = await createStudentAccount(
          parent,
          await readJson(request),
          deps(gateway),
        );
        return NextResponse.json(
          {
            student: {
              id: student.id,
              username: student.username,
              displayName: student.displayName,
            },
          },
          { status: 201 },
        );
      }),

    /** PUT /api/v1/parent/students/{studentId}/pin — { pin }. */
    resetPin: (request: NextRequest, studentId: string) =>
      guarded(request, options, true, async (gateway) => {
        const parent = await sessionUserFrom(request, gateway);
        if (!parent) return error(401, "signed_out");
        await limitClient(request, options, rateLimits.studentAccountChanges);
        await resetStudentPin(
          parent,
          studentId,
          await readJson(request),
          deps(gateway),
        );
        return new NextResponse(null, { status: 204 });
      }),

    /**
     * POST /api/v1/parent/students/{studentId}/keep — {}. Keeps an
     * inactive student's account for 12 more months (ADR-021).
     */
    keepStudent: (request: NextRequest, studentId: string) =>
      guarded(request, options, true, async (gateway) => {
        const parent = await sessionUserFrom(request, gateway);
        if (!parent) return error(401, "signed_out");
        await limitClient(request, options, rateLimits.studentAccountChanges);
        const { deleteOn } = await keepStudentAccount(
          parent,
          studentId,
          deps(gateway),
        );
        return NextResponse.json({ deleteOn: deleteOn.toISOString() });
      }),

    /**
     * POST /api/v1/parent/students/{studentId}/export — {} → a JSON file
     * of everything held about the student. POST, not GET, so the
     * same-origin check applies (browsers omit Origin on GET).
     */
    exportStudent: (request: NextRequest, studentId: string) =>
      guarded(request, options, true, async (gateway) => {
        const parent = await sessionUserFrom(request, gateway);
        if (!parent) return error(401, "signed_out");
        await limitClient(request, options, rateLimits.studentDataExports);
        const data = await exportStudentAccountData(
          parent,
          studentId,
          deps(gateway),
        );
        const day = data.exportedAt.toISOString().slice(0, 10);
        return new NextResponse(JSON.stringify(data, null, 2), {
          headers: {
            "content-type": "application/json; charset=utf-8",
            "content-disposition": `attachment; filename="${data.student.username}-data-${day}.json"`,
            "cache-control": "no-store",
          },
        });
      }),

    /**
     * DELETE /api/v1/parent/students/{studentId} — { confirmUsername }.
     * Deletes the student's account and all their data.
     */
    deleteStudent: (request: NextRequest, studentId: string) =>
      guarded(request, options, true, async (gateway) => {
        const parent = await sessionUserFrom(request, gateway);
        if (!parent) return error(401, "signed_out");
        await limitClient(request, options, rateLimits.studentAccountChanges);
        await deleteStudentAccount(
          parent,
          studentId,
          await readJson(request),
          deps(gateway),
        );
        return new NextResponse(null, { status: 204 });
      }),

    /**
     * DELETE /api/v1/parent/account — { idToken } from signing in again.
     * Deletes the parent, every linked student and all their data, then
     * clears the session cookie.
     */
    deleteParent: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const parent = await sessionUserFrom(request, gateway);
        if (!parent) return error(401, "signed_out");
        await limitClient(request, options, rateLimits.parentDeletions);
        const { studentsDeleted } = await deleteParentAccount(
          parent,
          await readJson(request),
          deps(gateway),
        );
        const response = NextResponse.json({ studentsDeleted });
        response.cookies.set(sessionCookieName, "", {
          httpOnly: true,
          sameSite: "strict",
          path: "/",
          maxAge: 0,
        });
        return response;
      }),
  };
}
