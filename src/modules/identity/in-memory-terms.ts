import type { TermsAcceptance, TermsAcceptanceRepository } from "./terms";

/** For unit tests and local tools. Not shared between server instances. */
export function createInMemoryTermsAcceptances(): TermsAcceptanceRepository {
  const records = new Map<string, TermsAcceptance>();
  return {
    async get(parentUid) {
      const record = records.get(parentUid);
      return record ? { ...record } : null;
    },
    async record(parentUid, acceptance) {
      records.set(parentUid, { ...acceptance });
    },
    async deleteForParent(parentUid) {
      records.delete(parentUid);
    },
  };
}
