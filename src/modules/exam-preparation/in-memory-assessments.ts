import type {
  Assessment,
  AssessmentRepository,
  AssessmentResult,
} from "./assessments";

/** For unit tests and local experiments; nothing is persisted. */
export function createInMemoryAssessments(): AssessmentRepository {
  const assessments = new Map<string, Assessment>();
  let next = 1;
  const copy = (assessment: Assessment): Assessment => ({
    ...assessment,
    topicIds: [...assessment.topicIds],
    questions: assessment.questions.map((question) => ({ ...question })),
    startedAt: new Date(assessment.startedAt),
    endsAt: new Date(assessment.endsAt),
    finishedAt: assessment.finishedAt && new Date(assessment.finishedAt),
    results: Object.fromEntries(
      Object.entries(assessment.results).map(
        ([id, result]): [string, AssessmentResult] => [
          id,
          { ...result, answeredAt: new Date(result.answeredAt) },
        ],
      ),
    ),
  });
  const own = (studentId: string, assessmentId: string) => {
    const assessment = assessments.get(assessmentId);
    return assessment && assessment.studentId === studentId ? assessment : null;
  };
  const newestFirst = (a: Assessment, b: Assessment) =>
    b.startedAt.getTime() - a.startedAt.getTime();

  return {
    async create(assessment) {
      const stored = copy({ ...assessment, id: `assessment-${next++}` });
      assessments.set(stored.id, stored);
      return copy(stored);
    },
    async get(studentId, assessmentId) {
      const assessment = own(studentId, assessmentId);
      return assessment ? copy(assessment) : null;
    },
    async findInProgress(studentId) {
      const found = [...assessments.values()]
        .filter((a) => a.studentId === studentId && a.finishedAt === null)
        .sort(newestFirst)[0];
      return found ? copy(found) : null;
    },
    async saveResult(studentId, assessmentId, questionId, result, latestAt) {
      const assessment = own(studentId, assessmentId);
      if (!assessment) return "not_found";
      if (!assessment.questions.some((q) => q.questionId === questionId)) {
        return "not_in_assessment";
      }
      if (assessment.finishedAt !== null) return "finished";
      if (result.answeredAt > latestAt) return "time_up";
      assessments.set(
        assessmentId,
        copy({
          ...assessment,
          results: { ...assessment.results, [questionId]: result },
        }),
      );
      return "saved";
    },
    async finish(studentId, assessmentId, at) {
      const assessment = own(studentId, assessmentId);
      if (!assessment) return null;
      if (assessment.finishedAt !== null) {
        return { assessment: copy(assessment), justFinished: false };
      }
      const finished = copy({ ...assessment, finishedAt: new Date(at) });
      assessments.set(assessmentId, finished);
      return { assessment: copy(finished), justFinished: true };
    },
    async listForStudent(studentId, limit) {
      return [...assessments.values()]
        .filter((a) => a.studentId === studentId)
        .sort(newestFirst)
        .slice(0, limit)
        .map(copy);
    },
    async deleteForStudent(studentId) {
      for (const [id, assessment] of assessments) {
        if (assessment.studentId === studentId) assessments.delete(id);
      }
    },
  };
}
