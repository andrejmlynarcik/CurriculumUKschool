import "server-only";
import type { Auth, DecodedIdToken } from "firebase-admin/auth";

import {
  AuthError,
  roleSchema,
  toSessionUser,
  trustedRole,
  type AuthGateway,
  type EmailAccount,
} from "@/modules/identity/session";

/**
 * AuthGateway backed by the Firebase Admin SDK. `adminEmail` is the only
 * address whose admin role is believed (ADR-027).
 */
export function createFirebaseAuthGateway(
  auth: Auth,
  adminEmail?: string,
): AuthGateway {
  const roleOf = (decoded: DecodedIdToken) =>
    trustedRole(
      {
        role: decoded.role,
        ...(decoded.email ? { email: decoded.email } : {}),
        emailVerified: decoded.email_verified === true,
      },
      adminEmail,
    );

  return {
    async verifyIdToken(idToken) {
      // checkRevoked: a token issued before sign-out-everywhere is refused.
      const decoded = await auth.verifyIdToken(idToken, true);
      return {
        uid: decoded.uid,
        role: roleOf(decoded),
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
        return toSessionUser({ uid: decoded.uid, role: roleOf(decoded) });
      } catch {
        return null;
      }
    },

    async getAccount(uid) {
      try {
        const { email, emailVerified, metadata } = await auth.getUser(uid);
        return {
          email,
          emailVerified,
          createdAt: new Date(metadata.creationTime),
        };
      } catch (error) {
        if (isUserNotFound(error)) return null;
        throw error;
      }
    },

    async listEmailAccounts() {
      const accounts: EmailAccount[] = [];
      let pageToken: string | undefined;
      do {
        const page = await auth.listUsers(1000, pageToken);
        for (const { uid, email, customClaims, metadata } of page.users) {
          if (!email) continue;
          accounts.push({
            uid,
            role: roleSchema.safeParse(customClaims?.role).data,
            lastActiveAt: new Date(
              metadata.lastSignInTime || metadata.creationTime,
            ),
          });
        }
        pageToken = page.pageToken;
      } while (pageToken);
      return accounts;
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
