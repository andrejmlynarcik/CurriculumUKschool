import {
  type AiTutorSettings,
  type AiTutorSettingsRepository,
  defaultAiTutorSettings,
} from "./settings";

/** For unit tests and local tools. Not shared between server instances. */
export function createInMemoryAiTutorSettings(): AiTutorSettingsRepository {
  const settings = new Map<string, AiTutorSettings>();
  return {
    async get(studentId) {
      return { ...(settings.get(studentId) ?? defaultAiTutorSettings) };
    },
    async setTutorOn(studentId, tutorOn, at) {
      const next = { tutorOn, updatedAt: at };
      settings.set(studentId, next);
      return { ...next };
    },
    async deleteForStudent(studentId) {
      settings.delete(studentId);
    },
  };
}
