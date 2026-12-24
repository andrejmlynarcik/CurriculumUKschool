import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import type { TermsAcceptanceRepository } from "@/modules/identity/terms";

/** Server-only collection: security rules deny all client access. */
export const termsAcceptancesCollection = "termsAcceptances";

const stored = z.object({
  parentUid: z.string(),
  version: z.string(),
  acceptedAt: z.instanceof(Timestamp),
  // Absent in agreements recorded before ADR-026.
  parentalResponsibility: z.boolean().default(false),
});

/** One document per parent: `termsAcceptances/{parentUid}`. */
export function createFirestoreTermsAcceptances(
  db: Firestore,
): TermsAcceptanceRepository {
  const acceptances = db.collection(termsAcceptancesCollection);
  return {
    async get(parentUid) {
      const snapshot = await acceptances.doc(parentUid).get();
      if (!snapshot.exists) return null;
      const data = stored.parse(snapshot.data());
      return {
        version: data.version,
        acceptedAt: data.acceptedAt.toDate(),
        parentalResponsibility: data.parentalResponsibility,
      };
    },
    async record(parentUid, { version, acceptedAt, parentalResponsibility }) {
      await acceptances.doc(parentUid).set({
        parentUid,
        version,
        acceptedAt: Timestamp.fromDate(acceptedAt),
        parentalResponsibility,
      });
    },
    async deleteForParent(parentUid) {
      await acceptances.doc(parentUid).delete();
    },
  };
}
