import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";

import { getServerEnv } from "@/infrastructure/config/server-env";
import { getAdminAuth } from "@/infrastructure/firebase/admin";
import type { AuthGateway, SessionUser } from "@/modules/identity/session";

import { createFirebaseAuthGateway } from "./firebase-auth-gateway";
import { createSessionRoutes, sessionCookieName } from "./route-handlers";

/** Null until a Firebase project is configured (emulators only for now). */
export function getAuthGateway(): AuthGateway | null {
  if (!getServerEnv().firebaseUseEmulators) return null;
  return createFirebaseAuthGateway(getAdminAuth());
}

export function getSessionRoutes() {
  const { appEnv } = getServerEnv();
  return createSessionRoutes({
    gateway: getAuthGateway,
    secureCookies: appEnv !== "development" && appEnv !== "test",
  });
}

/**
 * The signed-in user, verified with Firebase on every request (not
 * cached), so sign-out and revocation take effect immediately.
 * Reads cookies: call it inside a <Suspense> boundary.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const cookie = (await cookies()).get(sessionCookieName)?.value;
  if (!cookie) return null;
  const gateway = getAuthGateway();
  return gateway ? gateway.verifySessionCookie(cookie) : null;
});
