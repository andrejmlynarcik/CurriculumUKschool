import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  curriculumItemKinds,
  itemKey,
  type CurriculumItem,
  type CurriculumStore,
} from "@/modules/curriculum/versioning";

/**
 * Imported curriculum (docs/DATA_MODEL.md section 3). The current
 * version of each item is `curriculum/{kind}_{id}`; every version ever
 * imported is archived at `curriculum/{kind}_{id}/versions/{version}`.
 * Server only: the security rules deny all client access.
 */
export const curriculumCollection = "curriculum";

// Stored documents are checked on read; their content is then validated
// again exactly like the Git copy (src/modules/curriculum/load.ts).
const storedItem = z.object({
  kind: z.enum(curriculumItemKinds),
  id: z.string().min(1),
  version: z.number().int().min(1),
  data: z.record(z.string(), z.unknown()),
  body: z.string().optional(),
  topicId: z.string().optional(),
  contentHash: z.string().regex(/^[0-9a-f]{64}$/),
});

/** Firestore writes at most 500 operations per batch; two per item. */
const itemsPerBatch = 200;

export function createFirestoreCurriculumStore(db: Firestore): CurriculumStore {
  const collection = db.collection(curriculumCollection);

  return {
    async listCurrent() {
      const snapshot = await collection.get();
      return snapshot.docs.map((doc) => {
        const { kind, id, version, data, body, topicId, contentHash } =
          storedItem.parse(doc.data());
        return {
          kind,
          id,
          version,
          data,
          contentHash,
          ...(body === undefined ? {} : { body }),
          ...(topicId === undefined ? {} : { topicId }),
        };
      });
    },

    async save(items, importedAt) {
      for (let start = 0; start < items.length; start += itemsPerBatch) {
        const batch = db.batch();
        for (const item of items.slice(start, start + itemsPerBatch)) {
          const document = {
            ...stripUndefined(item),
            importedAt: Timestamp.fromDate(importedAt),
          };
          const current = collection.doc(itemKey(item));
          // create(): fails the batch if this version is already archived.
          batch.create(
            current.collection("versions").doc(String(item.version)),
            document,
          );
          batch.set(current, document);
        }
        await batch.commit();
      }
    },
  };
}

function stripUndefined(item: CurriculumItem) {
  return Object.fromEntries(
    Object.entries(item).filter(([, value]) => value !== undefined),
  );
}
