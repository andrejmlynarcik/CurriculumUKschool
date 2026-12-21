import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";

import { rateLimitCollection } from "@/infrastructure/rate-limit/firestore-rate-limiter";

import { aiUsageCollection } from "./firestore-ai-usage";

/**
 * Collections whose documents carry `expiresAt` and are useless after
 * it: rate-limit windows and daily AI counts. A Firestore TTL policy
 * would delete them, but needs billing; the daily retention job deletes
 * them instead (ADR-021, PRIVACY_REVIEW section 8 item 8).
 */
export const expiringCollections = [
  rateLimitCollection,
  aiUsageCollection,
] as const;

const pageSize = 400;

export interface ExpiredRecords {
  /** Documents past `expiresAt`, per collection. */
  found: Record<(typeof expiringCollections)[number], number>;
  deleted: number;
}

/** Deletes (or, in a dry run, counts) every document whose `expiresAt` is before `now`. */
export async function deleteExpiredRecords(
  db: Firestore,
  now: Date,
  { dryRun }: { dryRun: boolean },
): Promise<ExpiredRecords> {
  const cutoff = Timestamp.fromDate(now);
  const found = { rateLimits: 0, aiUsage: 0 };
  let deleted = 0;
  for (const name of expiringCollections) {
    const expired = db.collection(name).where("expiresAt", "<", cutoff);
    if (dryRun) {
      found[name] = (await expired.count().get()).data().count;
      continue;
    }
    for (;;) {
      const page = await expired.limit(pageSize).get();
      if (page.empty) break;
      const batch = db.batch();
      for (const doc of page.docs) batch.delete(doc.ref);
      await batch.commit();
      found[name] += page.size;
      deleted += page.size;
    }
  }
  return { found, deleted };
}
