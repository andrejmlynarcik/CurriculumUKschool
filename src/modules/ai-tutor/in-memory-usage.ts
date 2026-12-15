import { type AiUsageRepository, decideUsage } from "./usage";

/** For unit tests and local tools. Not shared between server instances. */
export function createInMemoryAiUsage(): AiUsageRepository {
  const counts = new Map<string, { studentId: string; count: number }>();
  const key = (studentId: string, day: string) => `${studentId}_${day}`;

  return {
    async consume(studentId, day, limit) {
      const used = counts.get(key(studentId, day))?.count ?? 0;
      const decision = decideUsage(used, limit);
      if (decision.allowed) {
        counts.set(key(studentId, day), { studentId, count: decision.used });
      }
      return decision;
    },
    async usedOn(studentId, day) {
      return counts.get(key(studentId, day))?.count ?? 0;
    },
    async deleteForStudent(studentId) {
      for (const [id, entry] of counts) {
        if (entry.studentId === studentId) counts.delete(id);
      }
    },
  };
}
