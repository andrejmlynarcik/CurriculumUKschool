import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  createFirestoreFamilies,
  familiesCollection,
} from "@/infrastructure/repositories/firestore-families";

import { describeFamiliesContract } from "../contracts/families.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describeFamiliesContract("Firestore", async () => {
  await db().recursiveDelete(db().collection(familiesCollection));
  return createFirestoreFamilies(db());
});
