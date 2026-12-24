import "server-only";
import type { Auth } from "firebase-admin/auth";

import {
  AuthError,
  roleSchema,
  toSessionUser,
  type AuthGateway,
} from "@/modules/identity/session";

/** AuthGateway backed by the Firebase Admin SDK. */
export function createFirebaseAuthGateway(auth: Auth): AuthGateway {
  return {
    async verifyIdToken(idToken) {
      // checkRevoked: a token issued before sign-out-everywhere is refused.
      const decoded = await auth.verifyIdToken(idToken, true);
      const role = roleSchema.safeParse(decoded.role);
      return {
        uid: decoded.uid,
        role: role.success ? role.data : undefined,
        signInProvider: decoded.firebase.sign_in_provider,
        authTime: new Date(decoded.auth_time * 1000),
        ...(decoded.email ? { email: decoded.email } : {}),
        emailVerified: decoded.email_verified === true,
      };
    },

    async setRole(uid, role) {
      await auth.setCustomUserClaims(uid, { role });
    },

    createSessionCookie(idToken, expiresInMs) {
      return auth.createSessionCookie(idToken, { expiresIn: expiresInMs });
    },

    async verifySessionCookie(cookie, { checkRevoked = true } = {}) {
      try {
        // Without checkRevoked this is a local signature check: no call
        // to Firebase once Google's public keys are cached.
        const decoded = await auth.verifySessionCookie(cookie, checkRevoked);
        return toSessionUser({ uid: decoded.uid, role: decoded.role });
      } catch {
        return null;
      }
    },

    async deleteUser(uid) {
      try {
        await auth.deleteUser(uid);
      } catch (error) {
        if (!isUserNotFound(error)) throw error;
      }
    },

    async revokeSessions(uid) {
      try {
        await auth.revokeRefreshTokens(uid);
      } catch (error) {
        if (!isUserNotFound(error)) throw error;
      }
    },

    async ensureRole(uid, role) {
      let claims: Record<string, unknown> | undefined;
      try {
        claims = (await auth.getUser(uid)).customClaims;
      } catch (error) {
        if (!isUserNotFound(error)) throw error;
        // Student accounts hold no personal data in Firebase Auth.
        await auth.createUser({ uid });
      }
      if (claims?.role === role) return;
      if (claims?.role !== undefined) throw new AuthError("role_conflict");
      await auth.setCustomUserClaims(uid, { ...claims, role });
    },

    createCustomToken(uid) {
      return auth.createCustomToken(uid);
    },
  };
}

function isUserNotFound(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "auth/user-not-found"
  );
}
