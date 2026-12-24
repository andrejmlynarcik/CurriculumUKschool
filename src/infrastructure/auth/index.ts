import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";

import { getServerEnv } from "@/infrastructure/config/server-env";
import {
  getAdminAuth,
  getAdminFirestore,
  isFirebaseConfigured,
} from "@/infrastructure/firebase/admin";
import { createFirestoreRateLimiter } from "@/infrastructure/rate-limit/firestore-rate-limiter";
import { usageDayOf } from "@/modules/ai-tutor/usage";
import {
  ensureFamily,
  mayAddStudents,
  type FamilyPolicy,
} from "@/modules/identity/families";
import type { PinHasher } from "@/modules/identity/pin";
import type { RateLimiter } from "@/modules/identity/rate-limit";
import {
  parentAllowlist,
  type AuthGateway,
  type ParentSignUpPolicy,
  type SessionUser,
} from "@/modules/identity/session";

import {
  getIdentityRepositories,
  getAiTutorSettings,
  getAiUsage,
  getAssessments,
  getExamSchedules,
  getFamilies,
  getPracticeProgress,
  getTermsAcceptances,
} from "@/infrastructure/repositories";

import { withTimeout } from "@/shared/utilities/with-timeout";

import { createAdminRoutes } from "./admin-routes";
import { createFirebaseAuthGateway } from "./firebase-auth-gateway";
import { createSessionRoutes, sessionCookieName } from "./route-handlers";
import { createScryptPinHasher } from "./scrypt-pin-hasher";
import { studentDataErasers } from "./student-data";
import { createStudentRoutes } from "./student-routes";

/** Null when no Firebase backend (emulators or test project) is set up. */
export function getAuthGateway(): AuthGateway | null {
  if (!isFirebaseConfigured()) return null;
  return createFirebaseAuthGateway(getAdminAuth(), getServerEnv().adminEmail);
}

let rateLimiter: RateLimiter | undefined;

export function getRateLimiter(): RateLimiter {
  rateLimiter ??= createFirestoreRateLimiter(getAdminFirestore());
  return rateLimiter;
}

export function rateLimitOptions() {
  return {
    rateLimiter: getRateLimiter,
    clientKeySecret: getServerEnv().pinPepper,
  };
}

/**
 * With an admin, anyone may sign up, and waits for the admin's check
 * before adding a child (ADR-027). Without one, only invited addresses
 * may, or anyone with the emulators (enforced by server-env).
 */
export function getParentSignUpPolicy(): ParentSignUpPolicy {
  const { parentSignUpAllowlist, adminEmail } = getServerEnv();
  return parentSignUpAllowlist && !adminEmail
    ? parentAllowlist(parentSignUpAllowlist)
    : { kind: "anyone" };
}

export function getFamilyPolicy(): FamilyPolicy {
  const { parentSignUpAllowlist, adminEmail } = getServerEnv();
  return {
    alreadyInvited: parentSignUpAllowlist ?? [],
    hasAdmin: adminEmail !== undefined,
  };
}

/** Whether this parent may add a child (ADR-027). */
export async function parentMayAddStudents(
  parentUid: string,
  gateway: AuthGateway | null = getAuthGateway(),
): Promise<boolean> {
  if (!gateway) return false;
  return mayAddStudents(
    await ensureFamily(parentUid, { families: getFamilies(), gateway }),
    getFamilyPolicy(),
  );
}

/** A parent's own records outside Firebase Auth, except the family's. */
const eraseTerms = (parentUid: string) =>
  getTermsAcceptances().deleteForParent(parentUid);

export function getAdminRoutes() {
  return createAdminRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    families: getFamilies,
    links: () => getIdentityRepositories().parentStudentLinks,
    policy: getFamilyPolicy,
    eraseParentData: () => [eraseTerms],
    log: (event) => console.info(JSON.stringify({ event })),
  });
}

export function getSessionRoutes() {
  const { appEnv, adminEmail } = getServerEnv();
  return createSessionRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    parentSignUp: getParentSignUpPolicy,
    adminEmail,
    terms: getTermsAcceptances,
    families: getFamilies,
    secureCookies: appEnv !== "development" && appEnv !== "test",
  });
}

let pinHasher: PinHasher | undefined;

export function getPinHasher(): PinHasher {
  pinHasher ??= createScryptPinHasher({ pepper: getServerEnv().pinPepper });
  return pinHasher;
}

export function getStudentRoutes() {
  return createStudentRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    repos: getIdentityRepositories,
    hasher: getPinHasher,
    eraseStudentData: () =>
      studentDataErasers({
        practice: getPracticeProgress,
        exams: getExamSchedules,
        assessments: getAssessments,
        aiUsage: getAiUsage,
        aiTutorSettings: getAiTutorSettings,
      }),
    eraseParentData: () => [
      eraseTerms,
      (parentUid) => getFamilies().deleteForParent(parentUid),
    ],
    mayAddStudents: (parentUid, gateway) =>
      parentMayAddStudents(parentUid, gateway),
    exportStudentData: () => [
      async (studentId) => ({
        questionProgress: await getPracticeProgress().listForStudent(studentId),
        practiceAttempts:
          await getPracticeProgress().listAttemptsForStudent(studentId),
      }),
      async (studentId) => ({
        examSchedules: await getExamSchedules().listForStudent(studentId),
        examSettings: await getExamSchedules().getSettings(studentId),
      }),
      async (studentId) => ({
        assessments: await getAssessments().listForStudent(
          studentId,
          Number.POSITIVE_INFINITY,
        ),
      }),
      async (studentId) => ({
        aiTutorSettings: await getAiTutorSettings().get(studentId),
      }),
      async (studentId, now) => {
        // Counts are kept for two days only (ADR-019).
        const days = [
          usageDayOf(new Date(now.getTime() - 24 * 60 * 60_000)),
          usageDayOf(now),
        ];
        const usage = getAiUsage();
        return {
          aiUsage: await Promise.all(
            days.map(async (day) => ({
              day,
              requests: await usage.usedOn(studentId, day),
            })),
          ),
        };
      },
    ],
  });
}

/** How long a page waits for Firebase before showing an error. */
export const backendTimeoutMs = 10_000;

/**
 * The signed-in user, verified with Firebase on every request (not
 * cached), so sign-out and revocation take effect immediately.
 * Reads cookies: call it inside a <Suspense> boundary.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const cookie = (await cookies()).get(sessionCookieName)?.value;
  if (!cookie) return null;
  // Verification reads the clock: do it at request time, not prerender.
  await io();
  const gateway = getAuthGateway();
  return gateway
    ? withTimeout(
        gateway.verifySessionCookie(cookie),
        backendTimeoutMs,
        "Session check",
      )
    : null;
});
