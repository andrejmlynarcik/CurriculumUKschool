import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  createFirestoreExamSchedules,
  examCollections,
} from "@/infrastructure/repositories/firestore-exams";

import { describeExamSchedulesContract } from "../contracts/exam-schedules.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describeExamSchedulesContract("Firestore", async () => {
  for (const name of Object.values(examCollections)) {
    await db().recursiveDelete(db().collection(name));
  }
  return createFirestoreExamSchedules(db());
});

describe("Firestore exam settings saved before ADR-021", () => {
  it("never applies extra time saved without the parent's consent", async () => {
    await db().recursiveDelete(db().collection(examCollections.examSettings));
    await db()
      .collection(examCollections.examSettings)
      .doc("student-1")
      .set({
        studentId: "student-1",
        studentMayEdit: true,
        extraTimePercent: 50,
        updatedAt: Timestamp.fromDate(new Date("2026-12-01T10:00:00Z")),
      });
    expect(
      await createFirestoreExamSchedules(db()).getSettings("student-1"),
    ).toMatchObject({
      studentMayEdit: true,
      extraTimePercent: 0,
      extraTimeConsentAt: null,
    });
  });
});
