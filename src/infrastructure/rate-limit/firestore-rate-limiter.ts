import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";

import {
  decideRequest,
  type RateLimiter,
  type RateLimitWindow,
} from "@/modules/identity/rate-limit";

/** Server-only collection: security rules deny all client access. */
export const rateLimitCollection = "rateLimits";

interface RateLimitDocument {
  windowStart: Timestamp;
  count: number;
  /** For a Firestore TTL policy, which deletes stale windows. */
  expiresAt: Timestamp;
}

/** Shared across server instances; one transaction per request. */
export function createFirestoreRateLimiter(db: Firestore): RateLimiter {
  return {
    async consume(clientKey, rule, now) {
      const ref = db
        .collection(rateLimitCollection)
        .doc(`${rule.bucket}_${clientKey}`);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        const data = snapshot.data() as Partial<RateLimitDocument> | undefined;
        const current: RateLimitWindow | null =
          data?.windowStart instanceof Timestamp &&
          typeof data.count === "number"
            ? { windowStart: data.windowStart.toDate(), count: data.count }
            : null;
        const decision = decideRequest(current, rule, now);
        if (!decision.allowed) {
          return { allowed: false, retryAfterMs: decision.retryAfterMs };
        }
        const document: RateLimitDocument = {
          windowStart: Timestamp.fromDate(decision.next.windowStart),
          count: decision.next.count,
          expiresAt: Timestamp.fromMillis(
            decision.next.windowStart.getTime() + rule.windowMs,
          ),
        };
        transaction.set(ref, document);
        return { allowed: true };
      });
    },
  };
}
