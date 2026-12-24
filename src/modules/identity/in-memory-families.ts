import type { Family, FamilyRepository } from "./families";

/** For unit tests and local tools. Not shared between server instances. */
export function createInMemoryFamilies(): FamilyRepository {
  const families = new Map<string, Family>();
  const byParent = (uid: string) =>
    [...families.values()].find((family) => family.signedUp?.uid === uid);
  const save = (family: Family) => {
    families.set(family.email, family);
    return structuredClone(family);
  };
  return {
    async getByParent(parentUid) {
      return structuredClone(byParent(parentUid) ?? null);
    },
    async get(email) {
      return structuredClone(families.get(email) ?? null);
    },
    async list() {
      return [...families.values()]
        .sort((a, b) => a.email.localeCompare(b.email))
        .map((family) => structuredClone(family));
    },
    async recordCheck(email, note, at) {
      const known = families.get(email);
      return save({
        email,
        invitedAt: known ? known.invitedAt : at,
        signedUp: known?.signedUp ?? null,
        check: { note, at },
      });
    },
    async recordSignUp(email, uid, at) {
      const known = families.get(email);
      return save({
        email,
        invitedAt: known?.invitedAt ?? null,
        signedUp: known?.signedUp?.uid === uid ? known.signedUp : { uid, at },
        check: known?.check ?? null,
      });
    },
    async withdraw(email) {
      const family = families.get(email);
      if (!family || family.signedUp) return false;
      return families.delete(email);
    },
    async deleteForParent(parentUid) {
      const family = byParent(parentUid);
      if (family) families.delete(family.email);
    },
  };
}
