import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  createFirestoreTermsAcceptances,
  termsAcceptancesCollection,
} from "@/infrastructure/repositories/firestore-terms-acceptances";

import { describeTermsAcceptancesContract } from "../contracts/terms-acceptances.contract";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describeTermsAcceptancesContract("Firestore", async () => {
  await db().recursiveDelete(db().collection(termsAcceptancesCollection));
  return createFirestoreTermsAcceptances(db());
});
