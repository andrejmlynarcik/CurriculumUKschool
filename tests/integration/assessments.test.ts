import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  assessmentCollections,
  createFirestoreAssessments,
} from "@/infrastructure/repositories/firestore-assessments";

import { describeAssessmentsContract } from "../contracts/assessments.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describeAssessmentsContract("Firestore", async () => {
  for (const name of Object.values(assessmentCollections)) {
    await db().recursiveDelete(db().collection(name));
  }
  return createFirestoreAssessments(db());
});
