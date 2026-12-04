import "server-only";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import type { IdentityRepositories } from "@/modules/identity/repositories";

import { createFirestoreIdentityRepositories } from "./firestore-identity";

let identity: IdentityRepositories | undefined;

/** Server-side composition root for identity persistence. */
export function getIdentityRepositories(): IdentityRepositories {
  identity ??= createFirestoreIdentityRepositories(getAdminFirestore());
  return identity;
}
