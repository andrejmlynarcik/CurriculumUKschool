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
