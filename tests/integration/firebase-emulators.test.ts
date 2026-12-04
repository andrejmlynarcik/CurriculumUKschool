import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  getAdminAuth,
  getAdminFirestore,
  getFirebaseAdminApp,
} from "@/infrastructure/firebase/admin";

// Smoke test: the server-side Firebase adapter reaches the local emulators
// and never a real project.
describe("Firebase emulators", () => {
  beforeAll(() => {
    if (!process.env.FIRESTORE_EMULATOR_HOST) {
      throw new Error("Run these tests with `npm run test:emulators`.");
    }
    process.env.FIREBASE_USE_EMULATORS = "true";
  });

  afterAll(async () => {
    await getFirestore().recursiveDelete(
      getFirestore().collection("smoke-tests"),
    );
  });

  const getFirestore = () => getAdminFirestore();

  it("uses the demo project", () => {
    expect(getFirebaseAdminApp().options.projectId).toBe("demo-year8-learning");
  });

  it("writes and reads a Firestore document", async () => {
    const ref = getFirestore().collection("smoke-tests").doc("hello");
    await ref.set({ message: "emulator works" });

    const snapshot = await ref.get();

    expect(snapshot.data()).toEqual({ message: "emulator works" });
  });

  it("creates and deletes an Auth user", async () => {
    const user = await getAdminAuth().createUser({
      displayName: "Test Parent",
    });

    expect((await getAdminAuth().getUser(user.uid)).displayName).toBe(
      "Test Parent",
    );

    await getAdminAuth().deleteUser(user.uid);
  });
});
