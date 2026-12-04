import "server-only";
import type { Auth } from "firebase-admin/auth";

import {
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
      };
    },

    async setRole(uid, role) {
      await auth.setCustomUserClaims(uid, { role });
    },

    createSessionCookie(idToken, expiresInMs) {
      return auth.createSessionCookie(idToken, { expiresIn: expiresInMs });
    },

    async verifySessionCookie(cookie) {
      try {
        const decoded = await auth.verifySessionCookie(cookie, true);
        return toSessionUser({ uid: decoded.uid, role: decoded.role });
      } catch {
        return null;
      }
    },

    async revokeSessions(uid) {
      await auth.revokeRefreshTokens(uid);
    },
  };
}
