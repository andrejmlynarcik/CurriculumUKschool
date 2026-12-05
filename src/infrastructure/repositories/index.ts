import "server-only";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { IdentityRepositories } from "@/modules/identity/repositories";

import { createFirestoreIdentityRepositories } from "./firestore-identity";
import { createFirestorePracticeProgress } from "./firestore-progress";

let identity: IdentityRepositories | undefined;

/** Server-side composition root for identity persistence. */
export function getIdentityRepositories(): IdentityRepositories {
  identity ??= createFirestoreIdentityRepositories(getAdminFirestore());
  return identity;
}

let progress: PracticeProgressRepository | undefined;

/** Server-side composition root for practice evidence. */
export function getPracticeProgress(): PracticeProgressRepository {
  progress ??= createFirestorePracticeProgress(getAdminFirestore());
  return progress;
}
