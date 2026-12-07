import {
  applyAttempt,
  applyHintsViewed,
  applySolutionViewed,
  type PracticeAttempt,
  type PracticeProgressRepository,
  type QuestionProgress,
} from "./progress";

/** For unit tests and local experiments; nothing is persisted. */
export function createInMemoryPracticeProgress(): PracticeProgressRepository & {
  attempts: PracticeAttempt[];
} {
  const records = new Map<string, QuestionProgress>();
  const attempts: PracticeAttempt[] = [];
  const key = (studentId: string, questionId: string) =>
    `${studentId}_${questionId}`;
  const copy = (record: QuestionProgress) => ({
    ...record,
    lastPractisedAt: new Date(record.lastPractisedAt),
  });

  return {
    attempts,
    async recordAttempt(attempt) {
      const id = key(attempt.studentId, attempt.questionId);
      const next = applyAttempt(records.get(id) ?? null, attempt);
      attempts.push({ ...attempt });
      records.set(id, next);
      return copy(next);
    },
    async recordSolutionViewed(ref, at) {
      const id = key(ref.studentId, ref.questionId);
      const next = applySolutionViewed(records.get(id) ?? null, ref, at);
      records.set(id, next);
      return copy(next);
    },
    async recordHintsViewed(ref, count, at) {
      const id = key(ref.studentId, ref.questionId);
      const next = applyHintsViewed(records.get(id) ?? null, ref, count, at);
      records.set(id, next);
      return copy(next);
    },
    async get(studentId, questionId) {
      const record = records.get(key(studentId, questionId));
      return record ? copy(record) : null;
    },
    async deleteForStudent(studentId) {
      for (const [id, record] of records) {
        if (record.studentId === studentId) records.delete(id);
      }
      for (let i = attempts.length - 1; i >= 0; i--) {
        if (attempts[i]?.studentId === studentId) attempts.splice(i, 1);
      }
    },

    async listAttemptsForStudent(studentId) {
      return attempts
        .filter((attempt) => attempt.studentId === studentId)
        .map((attempt) => ({ ...attempt, at: new Date(attempt.at) }))
        .sort((a, b) => a.at.getTime() - b.at.getTime());
    },

    async listForStudent(studentId) {
      return [...records.values()]
        .filter((record) => record.studentId === studentId)
        .map(copy);
    },
  };
}
