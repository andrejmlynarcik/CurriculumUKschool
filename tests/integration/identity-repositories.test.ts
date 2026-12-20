import { describe, expect, it } from "vitest";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  createFirestoreIdentityRepositories,
  identityCollections,
} from "@/infrastructure/repositories/firestore-identity";

import { describeIdentityRepositoryContract } from "../contracts/identity-repositories.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

async function clearIdentityCollections() {
  for (const name of Object.values(identityCollections)) {
    await db().recursiveDelete(db().collection(name));
  }
}

describeIdentityRepositoryContract("Firestore", async () => {
  await clearIdentityCollections();
  return createFirestoreIdentityRepositories(db());
});

describe("Firestore identity documents", () => {
  it("store only the minimum data, with server timestamps", async () => {
    await clearIdentityCollections();
    const repos = createFirestoreIdentityRepositories(db());

    const profile = await repos.studentProfiles.create({
      username: "data_check",
      displayName: "Alex",
      parentUid: "parent-1",
    });

    const stored = await db()
      .collection(identityCollections.studentProfiles)
      .doc(profile.id)
      .get();
    expect(Object.keys(stored.data() ?? {}).sort()).toEqual([
      "activeAt",
      "createdAt",
      "displayName",
      "username",
      "yearGroup",
    ]);
    expect(
      (
        await db()
          .collection(identityCollections.parentStudentLinks)
          .doc(`parent-1_${profile.id}`)
          .get()
      ).data(),
    ).toMatchObject({ parentUid: "parent-1", studentId: profile.id });
  });

  it("does not trust a link whose fields disagree with its ID", async () => {
    await clearIdentityCollections();
    await db()
      .collection(identityCollections.parentStudentLinks)
      .doc("parent-1_student-1")
      .set({
        parentUid: "parent-2",
        studentId: "student-1",
        createdAt: new Date(),
      });

    const repos = createFirestoreIdentityRepositories(db());

    expect(
      await repos.parentStudentLinks.isLinked("parent-1", "student-1"),
    ).toBe(false);
  });
});
