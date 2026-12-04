import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  createFirestoreRateLimiter,
  rateLimitCollection,
} from "@/infrastructure/rate-limit/firestore-rate-limiter";

import { describeRateLimiterContract } from "../contracts/rate-limiter.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describeRateLimiterContract("Firestore", async () => {
  await db().recursiveDelete(db().collection(rateLimitCollection));
  return createFirestoreRateLimiter(db());
});
