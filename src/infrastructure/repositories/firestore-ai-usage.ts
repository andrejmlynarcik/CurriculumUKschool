import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";

import {
  type AiUsageRepository,
  decideUsage,
  usageExpiresAt,
} from "@/modules/ai-tutor/usage";

/** Server-only collection: security rules deny all client access. */
export const aiUsageCollection = "aiUsage";

interface AiUsageDocument {
  studentId: string;
  day: string;
  count: number;
  /** After this, the daily retention job deletes the counter. */
  expiresAt: Timestamp;
}

function countOf(data: unknown): number {
  const count = (data as Partial<AiUsageDocument> | undefined)?.count;
  return typeof count === "number" && Number.isInteger(count) && count >= 0
    ? count
    : 0;
}

/** One document per student per day: `{studentId}_{day}`, a count only. */
export function createFirestoreAiUsage(db: Firestore): AiUsageRepository {
  const usage = db.collection(aiUsageCollection);
  const ref = (studentId: string, day: string) =>
    usage.doc(`${studentId}_${day}`);

  return {
    async consume(studentId, day, limit) {
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref(studentId, day));
        const decision = decideUsage(countOf(snapshot.data()), limit);
        if (decision.allowed) {
          const document: AiUsageDocument = {
            studentId,
            day,
            count: decision.used,
            expiresAt: Timestamp.fromDate(usageExpiresAt(day)),
          };
          transaction.set(ref(studentId, day), document);
        }
        return decision;
      });
    },
    async usedOn(studentId, day) {
      return countOf((await ref(studentId, day).get()).data());
    },
    async deleteForStudent(studentId) {
      for (;;) {
        const page = await usage
          .where("studentId", "==", studentId)
          .limit(400)
          .get();
        if (page.empty) break;
        const batch = db.batch();
        for (const doc of page.docs) batch.delete(doc.ref);
        await batch.commit();
      }
    },
  };
}
