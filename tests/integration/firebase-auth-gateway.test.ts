import { beforeAll, describe, expect, it } from "vitest";

import { createFirebaseAuthGateway } from "@/infrastructure/auth/firebase-auth-gateway";
import { createScryptPinHasher } from "@/infrastructure/auth/scrypt-pin-hasher";
import {
  getAdminAuth,
  getAdminFirestore,
} from "@/infrastructure/firebase/admin";
import { createFirestoreIdentityRepositories } from "@/infrastructure/repositories/firestore-identity";
import {
  AuthError,
  parentAllowlist,
  registerParent,
  startSession,
  type AuthGateway,
} from "@/modules/identity/session";
import {
  createStudentAccount,
  signInStudent,
} from "@/modules/identity/student-accounts";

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

/** Signs up, then opens the emailed link, as the emulator lets us do. */
async function signUpConfirmed(email: string) {
  const { idToken, localId } = await signUp(email);
  await emulatorCall("accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken,
  });
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const response = await fetch(
    `http://${host}/emulator/v1/projects/${process.env.GCLOUD_PROJECT}/oobCodes`,
  );
  const { oobCodes } = (await response.json()) as {
    oobCodes: { email: string; oobCode: string }[];
  };
  const code = oobCodes.find((entry) => entry.email === email);
  await emulatorCall("accounts:update", { oobCode: code?.oobCode });
  return { idToken: (await signIn(email)).idToken, localId };
}

const anyone = { kind: "anyone" } as const;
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
    const { idToken, localId } = await signUpConfirmed(email);

    await expect(startSession(gateway, idToken)).rejects.toMatchObject({
      code: "no_role",
    });
    await registerParent(gateway, idToken, anyone);

    // The role appears in tokens issued after it was set.
    const fresh = await signIn(email);
    const session = await startSession(gateway, fresh.idToken);

    expect(session.user).toEqual({ uid: localId, role: "parent" });
    expect(await gateway.verifySessionCookie(session.cookie)).toEqual({
      uid: localId,
      role: "parent",
    });
  });

  it("gives no role or session until the emailed link is opened", async () => {
    const email = unique();
    const { idToken, localId } = await signUp(email);

    await expect(
      registerParent(gateway, idToken, anyone),
    ).rejects.toMatchObject({ code: "email_not_verified" });
    expect(
      (await getAdminAuth().getUser(localId)).customClaims,
    ).toBeUndefined();

    // A parent from before ADR-023: has the role, never confirmed.
    await gateway.setRole(localId, "parent");
    await expect(
      startSession(gateway, (await signIn(email)).idToken),
    ).rejects.toMatchObject({ code: "email_not_verified" });
  });

  it("checks the verified email against the sign-up allowlist", async () => {
    const invitedEmail = unique();
    const invited = parentAllowlist([invitedEmail.toUpperCase()]);
    const stranger = await signUp(unique());
    const guest = await signUpConfirmed(invitedEmail);

    await expect(
      registerParent(gateway, stranger.idToken, invited),
    ).rejects.toMatchObject({ code: "not_invited" });
    await expect(
      registerParent(gateway, guest.idToken, invited),
    ).resolves.toEqual({ uid: guest.localId, role: "parent" });
  });

  it("refuses to make a custom-token (student) account a parent", async () => {
    const uid = `student-${crypto.randomUUID()}`;
    const customToken = await getAdminAuth().createCustomToken(uid);
    const { idToken } = await emulatorCall("accounts:signInWithCustomToken", {
      token: customToken,
    });

    const attempt = registerParent(gateway, idToken, anyone);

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
    const { idToken, localId } = await signUpConfirmed(email);
    await registerParent(gateway, idToken, anyone);
    const { cookie } = await startSession(
      gateway,
      (await signIn(email)).idToken,
    );

    // Revocation has one-second granularity.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await gateway.revokeSessions(localId);

    expect(await gateway.verifySessionCookie(cookie)).toBeNull();
  });

  it("deletes an account: its sessions stop working", async () => {
    const email = unique();
    const { idToken, localId } = await signUpConfirmed(email);
    await registerParent(gateway, idToken, anyone);
    const { cookie } = await startSession(
      gateway,
      (await signIn(email)).idToken,
    );

    await gateway.deleteUser(localId);
    await gateway.deleteUser(localId); // Already gone: not an error.

    expect(await gateway.verifySessionCookie(cookie)).toBeNull();
    await expect(getAdminAuth().getUser(localId)).rejects.toThrow();
  });

  it("signs a student in with username and PIN", async () => {
    const deps = {
      gateway,
      repos: createFirestoreIdentityRepositories(getAdminFirestore()),
      hasher: createScryptPinHasher({ params: { N: 2 ** 10, r: 8, p: 1 } }),
    };
    const username = `kid_${crypto.randomUUID().slice(0, 8)}`;
    const student = await createStudentAccount(
      { uid: "parent-for-pin-test", role: "parent" },
      { username, displayName: "Alex", pin: "2749" },
      deps,
    );

    const { customToken } = await signInStudent(
      { username, pin: "2749" },
      deps,
    );
    const { idToken } = await emulatorCall("accounts:signInWithCustomToken", {
      token: customToken,
    });
    const session = await startSession(gateway, idToken);

    expect(session.user).toEqual({ uid: student.id, role: "student" });
    expect(session.maxAgeSeconds).toBe(12 * 60 * 60);
    // The Auth account holds no personal data.
    const account = await getAdminAuth().getUser(student.id);
    expect(account.email).toBeUndefined();
    expect(account.displayName).toBeUndefined();
    // And a student can never become a parent.
    await expect(
      registerParent(gateway, idToken, anyone),
    ).rejects.toMatchObject({
      code: "role_conflict",
    });
  });

  it("refuses a student who added a password to their own account", async () => {
    // Anyone signed in may do this from the browser with Firebase's public
    // API. It must not become a way in that a PIN reset doesn't close.
    const uid = `student-${crypto.randomUUID()}`;
    await gateway.ensureRole(uid, "student");
    const withPin = await emulatorCall("accounts:signInWithCustomToken", {
      token: await gateway.createCustomToken(uid),
    });
    await expect(startSession(gateway, withPin.idToken)).resolves.toBeDefined();
    const email = unique();
    await emulatorCall("accounts:update", {
      idToken: withPin.idToken,
      email,
      password: "correct-horse-42",
    });
    await gateway.revokeSessions(uid); // What a PIN reset does.

    const { idToken, localId } = await signIn(email);
    expect(localId).toBe(uid);
    await expect(startSession(gateway, idToken)).rejects.toMatchObject({
      code: "provider_not_allowed",
    });
  });
});
