import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  aiTutorSettingsCollection,
  createFirestoreAiTutorSettings,
} from "@/infrastructure/repositories/firestore-ai-tutor-settings";

import { describeAiTutorSettingsContract } from "../contracts/ai-tutor-settings.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describeAiTutorSettingsContract("Firestore", async () => {
  await db().recursiveDelete(db().collection(aiTutorSettingsCollection));
  return createFirestoreAiTutorSettings(db());
});
