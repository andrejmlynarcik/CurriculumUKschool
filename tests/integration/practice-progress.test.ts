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
