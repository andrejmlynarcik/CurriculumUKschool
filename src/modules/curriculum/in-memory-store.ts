import {
  itemKey,
  type CurriculumItem,
  type CurriculumStore,
} from "./versioning";

/** Firestore refuses an array directly inside another array. */
function hasNestedArray(value: unknown, insideArray = false): boolean {
  if (Array.isArray(value)) {
    return (
      insideArray || value.some((element) => hasNestedArray(element, true))
    );
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).some((child) => hasNestedArray(child));
  }
  return false;
}

/**
 * For unit tests. Archives every version, and refuses what Firestore
 * cannot store, like the Firestore store.
 */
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
        if (hasNestedArray(item)) {
          throw new Error(
            `${itemKey(item)} has an array inside an array, which Firestore cannot store`,
          );
        }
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
