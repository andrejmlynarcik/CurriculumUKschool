import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  assessmentRules,
  type Assessment,
  type AssessmentRepository,
  type AssessmentResult,
} from "@/modules/exam-preparation/assessments";

/**
 * Firestore collection (docs/DATA_MODEL.md, ADR-018). Server only: the
 * security rules deny every client read and write.
 */
export const assessmentCollections = {
  assessments: "assessments",
} as const;

const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());

// Stored documents are validated on read rather than trusted.
const storedResult = z.object({
  result: z.enum(["correct", "incorrect"]),
  answeredAt: timestamp,
});

const storedAssessment = z.object({
  studentId: z.string().min(1),
  kind: z.enum(["topic_check", "mock_exam"]),
  subjectId: z.string().min(1),
  topicIds: z.array(z.string().min(1)).min(1),
  examId: z.string().min(1).nullable(),
  questions: z
    .array(
      z.object({
        questionId: z.string().min(1),
        questionVersion: z.number().int().min(1),
        objectiveId: z.string().min(1),
      }),
    )
    .min(1)
    .max(assessmentRules.mockExamQuestions),
  startedAt: timestamp,
  endsAt: timestamp,
  finishedAt: timestamp.nullable(),
  results: z.record(z.string(), storedResult),
});

function parse(id: string, data: unknown): Assessment {
  return { id, ...storedAssessment.parse(data) };
}

const resultsDocument = (results: Readonly<Record<string, AssessmentResult>>) =>
  Object.fromEntries(
    Object.entries(results).map(([id, result]) => [
      id,
      {
        result: result.result,
        answeredAt: Timestamp.fromDate(result.answeredAt),
      },
    ]),
  );

const validId = (id: string) => /^[A-Za-z0-9]{1,64}$/.test(id);

export function createFirestoreAssessments(
  db: Firestore,
): AssessmentRepository {
  const assessments = db.collection(assessmentCollections.assessments);
  const newestFirst = (a: Assessment, b: Assessment) =>
    b.startedAt.getTime() - a.startedAt.getTime();

  async function own(studentId: string, assessmentId: string) {
    if (!validId(assessmentId)) return null;
    const snapshot = await assessments.doc(assessmentId).get();
    if (!snapshot.exists) return null;
    const assessment = parse(snapshot.id, snapshot.data());
    return assessment.studentId === studentId ? assessment : null;
  }

  return {
    async create(assessment) {
      const ref = assessments.doc();
      await ref.create({
        ...assessment,
        topicIds: [...assessment.topicIds],
        questions: assessment.questions.map((question) => ({ ...question })),
        startedAt: Timestamp.fromDate(assessment.startedAt),
        endsAt: Timestamp.fromDate(assessment.endsAt),
        finishedAt: assessment.finishedAt
          ? Timestamp.fromDate(assessment.finishedAt)
          : null,
        results: resultsDocument(assessment.results),
      });
      return (await own(assessment.studentId, ref.id))!;
    },

    get: own,

    async findInProgress(studentId) {
      // Equality filters only, so no composite index is needed.
      const snapshot = await assessments
        .where("studentId", "==", studentId)
        .where("finishedAt", "==", null)
        .get();
      return (
        snapshot.docs
          .map((doc) => parse(doc.id, doc.data()))
          .sort(newestFirst)[0] ?? null
      );
    },

    async saveResult(studentId, assessmentId, questionId, result, latestAt) {
      if (!validId(assessmentId)) return "not_found";
      const ref = assessments.doc(assessmentId);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) return "not_found";
        const assessment = parse(snapshot.id, snapshot.data());
        if (assessment.studentId !== studentId) return "not_found";
        if (!assessment.questions.some((q) => q.questionId === questionId)) {
          return "not_in_assessment";
        }
        if (assessment.finishedAt !== null) return "finished";
        if (result.answeredAt > latestAt) return "time_up";
        // The whole map is written: question IDs contain "-", which a
        // dotted field path would need escaping for.
        transaction.update(ref, {
          results: resultsDocument({
            ...assessment.results,
            [questionId]: result,
          }),
        });
        return "saved";
      });
    },

    async finish(studentId, assessmentId, at) {
      if (!validId(assessmentId)) return null;
      const ref = assessments.doc(assessmentId);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists) return null;
        const assessment = parse(snapshot.id, snapshot.data());
        if (assessment.studentId !== studentId) return null;
        if (assessment.finishedAt !== null) {
          return { assessment, justFinished: false };
        }
        transaction.update(ref, { finishedAt: Timestamp.fromDate(at) });
        return {
          assessment: { ...assessment, finishedAt: at },
          justFinished: true,
        };
      });
    },

    async listForStudent(studentId, limit) {
      // Equality only, so no composite index is needed; sorted here.
      const snapshot = await assessments
        .where("studentId", "==", studentId)
        .get();
      return snapshot.docs
        .map((doc) => parse(doc.id, doc.data()))
        .sort(newestFirst)
        .slice(0, limit);
    },

    async deleteForStudent(studentId) {
      // A query per batch, until none are left (500 writes per batch).
      for (;;) {
        const page = await assessments
          .where("studentId", "==", studentId)
          .limit(400)
          .get();
        if (page.empty) break;
        const batch = db.batch();
        for (const doc of page.docs) batch.delete(doc.ref);
        await batch.commit();
      }
    },
  };
}
