import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  aiUsageCollection,
  createFirestoreAiUsage,
} from "@/infrastructure/repositories/firestore-ai-usage";

import { describeAiUsageContract } from "../contracts/ai-usage.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describeAiUsageContract("Firestore", async () => {
  await db().recursiveDelete(db().collection(aiUsageCollection));
  return createFirestoreAiUsage(db());
});
