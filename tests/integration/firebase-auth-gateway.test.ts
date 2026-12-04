import { beforeAll, describe, expect, it } from "vitest";

import { createFirebaseAuthGateway } from "@/infrastructure/auth/firebase-auth-gateway";
import { getAdminAuth } from "@/infrastructure/firebase/admin";
import {
  AuthError,
  registerParent,
  startSession,
  type AuthGateway,
} from "@/modules/identity/session";

// Real Firebase Auth behaviour (custom claims, session cookies, revocation)
// against the Auth emulator.

const authEmulator = () => {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!host) throw new Error("Run these tests with `npm run test:emulators`.");
  return `http://${host}/identitytoolkit.googleapis.com/v1`;
};

async function emulatorCall(
  path: string,
  body: object,
): Promise<{ idToken: string; localId: string }> {
  const response = await fetch(`${authEmulator()}/${path}?key=demo-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, returnSecureToken: true }),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()) as { idToken: string; localId: string };
}

const signUp = (email: string) =>
  emulatorCall("accounts:signUp", { email, password: "correct-horse-42" });
const signIn = (email: string) =>
  emulatorCall("accounts:signInWithPassword", {
    email,
    password: "correct-horse-42",
  });

const unique = () => `parent-${crypto.randomUUID()}@example.test`;

describe("Firebase auth gateway", () => {
  let gateway: AuthGateway;

  beforeAll(() => {
    authEmulator();
    process.env.FIREBASE_USE_EMULATORS = "true";
    gateway = createFirebaseAuthGateway(getAdminAuth());
  });

  it("registers a parent and starts a parent session", async () => {
    const email = unique();
    const { idToken, localId } = await signUp(email);

    await expect(startSession(gateway, idToken)).rejects.toMatchObject({
      code: "no_role",
    });
    await registerParent(gateway, idToken);

    // The role appears in tokens issued after it was set.
    const fresh = await signIn(email);
    const session = await startSession(gateway, fresh.idToken);

    expect(session.user).toEqual({ uid: localId, role: "parent" });
    expect(await gateway.verifySessionCookie(session.cookie)).toEqual({
      uid: localId,
      role: "parent",
    });
  });

  it("refuses to make a custom-token (student) account a parent", async () => {
    const uid = `student-${crypto.randomUUID()}`;
    const customToken = await getAdminAuth().createCustomToken(uid);
    const { idToken } = await emulatorCall("accounts:signInWithCustomToken", {
      token: customToken,
    });

    const attempt = registerParent(gateway, idToken);

    await expect(attempt).rejects.toBeInstanceOf(AuthError);
    await expect(attempt).rejects.toMatchObject({
      code: "provider_not_allowed",
    });
    expect((await getAdminAuth().getUser(uid)).customClaims).toBeUndefined();
  });

  it("rejects forged and garbage cookies", async () => {
    expect(await gateway.verifySessionCookie("not-a-cookie")).toBeNull();
    expect(await gateway.verifySessionCookie("")).toBeNull();
  });

  it("signs out everywhere: revoked session cookies stop working", async () => {
    const email = unique();
    const { idToken, localId } = await signUp(email);
    await registerParent(gateway, idToken);
    const { cookie } = await startSession(
      gateway,
      (await signIn(email)).idToken,
    );

    // Revocation has one-second granularity.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await gateway.revokeSessions(localId);

    expect(await gateway.verifySessionCookie(cookie)).toBeNull();
  });
});
