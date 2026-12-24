import type {
  ExamSchedule,
  ExamScheduleRepository,
  ExamSettings,
} from "./exams";

/** For unit tests and local experiments; nothing is persisted. */
export function createInMemoryExamSchedules(): ExamScheduleRepository {
  const exams = new Map<string, ExamSchedule>();
  const settings = new Map<string, ExamSettings>();
  let next = 1;
  const copy = (exam: ExamSchedule): ExamSchedule => ({
    ...exam,
    topicIds: [...exam.topicIds],
    createdBy: { ...exam.createdBy },
    createdAt: new Date(exam.createdAt),
    updatedAt: new Date(exam.updatedAt),
  });
  const current = (studentId: string): ExamSettings =>
    settings.get(studentId) ?? {
      studentId,
      studentMayEdit: false,
      extraTimePercent: 0,
      extraTimeConsentAt: null,
      extraTimeAgreedAt: null,
      updatedAt: null,
    };
  const save = (stored: ExamSettings) => {
    const copied = {
      ...stored,
      extraTimeConsentAt:
        stored.extraTimeConsentAt && new Date(stored.extraTimeConsentAt),
      extraTimeAgreedAt:
        stored.extraTimeAgreedAt && new Date(stored.extraTimeAgreedAt),
      updatedAt: stored.updatedAt && new Date(stored.updatedAt),
    };
    settings.set(stored.studentId, copied);
    return { ...copied };
  };
  const own = (studentId: string, examId: string) => {
    const exam = exams.get(examId);
    return exam && exam.studentId === studentId ? exam : null;
  };

  return {
    async create(exam) {
      const stored = copy({ ...exam, id: `exam-${next++}` });
      exams.set(stored.id, stored);
      return copy(stored);
    },
    async get(studentId, examId) {
      const exam = own(studentId, examId);
      return exam ? copy(exam) : null;
    },
    async update(studentId, examId, changes) {
      const exam = own(studentId, examId);
      if (!exam) return null;
      const updated = copy({ ...exam, ...changes });
      exams.set(examId, updated);
      return copy(updated);
    },
    async delete(studentId, examId) {
      if (!own(studentId, examId)) return false;
      exams.delete(examId);
      return true;
    },
    async listForStudent(studentId) {
      return [...exams.values()]
        .filter((exam) => exam.studentId === studentId)
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.createdAt.getTime() - b.createdAt.getTime(),
        )
        .map(copy);
    },
    async getSettings(studentId) {
      return { ...current(studentId) };
    },
    async setStudentMayEdit(studentId, studentMayEdit, at) {
      return save({ ...current(studentId), studentMayEdit, updatedAt: at });
    },
    async setExtraTime(studentId, extraTimePercent, consentAt, at) {
      const before = current(studentId);
      return save({
        ...before,
        extraTimePercent,
        extraTimeConsentAt: consentAt,
        extraTimeAgreedAt:
          before.extraTimePercent === extraTimePercent
            ? before.extraTimeAgreedAt
            : null,
        updatedAt: at,
      });
    },
    async setExtraTimeAgreed(studentId, percent, agreedAt, at) {
      const before = current(studentId);
      if (agreedAt && (percent === 0 || percent !== before.extraTimePercent)) {
        return null;
      }
      return save({ ...before, extraTimeAgreedAt: agreedAt, updatedAt: at });
    },
    async deleteForStudent(studentId) {
      for (const [id, exam] of exams) {
        if (exam.studentId === studentId) exams.delete(id);
      }
      settings.delete(studentId);
    },
  };
}
