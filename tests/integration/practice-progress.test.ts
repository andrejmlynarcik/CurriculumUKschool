import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  createFirestorePracticeProgress,
  progressCollections,
} from "@/infrastructure/repositories/firestore-progress";

import { describePracticeProgressContract } from "../contracts/practice-progress.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describePracticeProgressContract("Firestore", async () => {
  for (const name of Object.values(progressCollections)) {
    await db().recursiveDelete(db().collection(name));
  }
  return createFirestorePracticeProgress(db());
});

describe("Firestore practice progress, before hints were tracked", () => {
  it("reads a summary without hintsViewed as no hints", async () => {
    await db()
      .collection(progressCollections.questionProgress)
      .doc("student-9_ALG-001-Q001")
      .set({
        studentId: "student-9",
        questionId: "ALG-001-Q001",
        objectiveId: "ALG-001",
        attempts: 2,
        bestCorrectSupport: "independent",
        solutionViewed: false,
        lastPractisedAt: Timestamp.fromDate(new Date("2026-12-01T10:00:00Z")),
      });

    const repository = createFirestorePracticeProgress(db());
    expect(await repository.get("student-9", "ALG-001-Q001")).toMatchObject({
      attempts: 2,
      hintsViewed: 0,
    });
  });
});
