import {
  itemKey,
  type CurriculumItem,
  type CurriculumStore,
} from "./versioning";

/** For unit tests. Archives every version, like the Firestore store. */
export function createInMemoryCurriculumStore(): CurriculumStore & {
  archive: Map<string, CurriculumItem>;
} {
  const current = new Map<string, CurriculumItem>();
  const archive = new Map<string, CurriculumItem>();
  return {
    archive,
    async listCurrent() {
      return [...current.values()].sort((a, b) =>
        itemKey(a).localeCompare(itemKey(b)),
      );
    },
    async save(items) {
      for (const item of items) {
        const archived = `${itemKey(item)}@${item.version}`;
        if (archive.has(archived)) {
          throw new Error(`${archived} is already archived`);
        }
      }
      for (const item of items) {
        archive.set(`${itemKey(item)}@${item.version}`, structuredClone(item));
        current.set(itemKey(item), structuredClone(item));
      }
    },
  };
}
