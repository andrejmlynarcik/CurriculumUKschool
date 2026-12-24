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
      const agreed = settings.get(studentId)?.studentAgreedAt ?? null;
      const next = {
        tutorOn,
        studentAgreedAt: tutorOn ? agreed : null,
        updatedAt: at,
      };
      settings.set(studentId, next);
      return { ...next };
    },
    async setStudentAgreed(studentId, agreedAt, at) {
      const current = settings.get(studentId) ?? defaultAiTutorSettings;
      if (agreedAt && !current.tutorOn) return null;
      const next = { ...current, studentAgreedAt: agreedAt, updatedAt: at };
      settings.set(studentId, next);
      return { ...next };
    },
    async deleteForStudent(studentId) {
      settings.delete(studentId);
    },
  };
}
