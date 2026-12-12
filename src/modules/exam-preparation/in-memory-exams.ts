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
      const stored = settings.get(studentId);
      return stored
        ? { ...stored }
        : { studentId, studentMayEdit: false, updatedAt: null };
    },
    async setStudentMayEdit(studentId, studentMayEdit, at) {
      const stored = { studentId, studentMayEdit, updatedAt: new Date(at) };
      settings.set(studentId, stored);
      return { ...stored };
    },
    async deleteForStudent(studentId) {
      for (const [id, exam] of exams) {
        if (exam.studentId === studentId) exams.delete(id);
      }
      settings.delete(studentId);
    },
  };
}
