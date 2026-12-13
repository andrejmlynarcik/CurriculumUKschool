import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { supportLevels } from "@/modules/assessment/practice";
import {
  applyAttempt,
  applyHintsViewed,
  applySolutionViewed,
  type PracticeAttempt,
  type PracticeProgressRepository,
  type QuestionProgress,
} from "@/modules/assessment/progress";

/**
 * Firestore collections (docs/DATA_MODEL.md section 2). Server only:
 * the security rules deny every client read and write.
 */
export const progressCollections = {
  practiceAttempts: "practiceAttempts",
  questionProgress: "questionProgress",
} as const;

const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());

// Stored documents are validated on read rather than trusted.
const storedProgress = z.object({
  studentId: z.string().min(1),
  questionId: z.string().min(1),
  objectiveId: z.string().min(1),
  attempts: z.number().int().min(0),
  bestCorrectSupport: z.enum(supportLevels).nullable(),
  // Absent in summaries written before hints were tracked.
  hintsViewed: z.number().int().min(0).default(0),
  solutionViewed: z.boolean(),
  lastPractisedAt: timestamp,
});

const storedAttempt = z.object({
  studentId: z.string().min(1),
  questionId: z.string().min(1),
  questionVersion: z.number().int().min(1),
  objectiveId: z.string().min(1),
  result: z.enum(["correct", "incorrect"]),
  support: z.enum(supportLevels),
  // Only on answers given in a timed assessment (ADR-018).
  assessmentId: z.string().min(1).optional(),
  at: timestamp,
});

function parse(data: unknown): QuestionProgress {
  return storedProgress.parse(data);
}

function toDocument(record: QuestionProgress) {
  return {
    ...record,
    lastPractisedAt: Timestamp.fromDate(record.lastPractisedAt),
  };
}

export function createFirestorePracticeProgress(
  db: Firestore,
): PracticeProgressRepository {
  const progress = db.collection(progressCollections.questionProgress);
  const attempts = db.collection(progressCollections.practiceAttempts);
  const ref = (studentId: string, questionId: string) =>
    progress.doc(`${studentId}_${questionId}`);

  return {
    async recordAttempt(attempt) {
      const summaryRef = ref(attempt.studentId, attempt.questionId);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(summaryRef);
        const next = applyAttempt(
          snapshot.exists ? parse(snapshot.data()) : null,
          attempt,
        );
        // Firestore refuses undefined fields: practice has no assessment.
        const { assessmentId, ...rest } = attempt;
        transaction.create(attempts.doc(), {
          ...rest,
          ...(assessmentId === undefined ? {} : { assessmentId }),
          at: Timestamp.fromDate(attempt.at),
        });
        transaction.set(summaryRef, toDocument(next));
        return next;
      });
    },

    async recordSolutionViewed(question, at) {
      const summaryRef = ref(question.studentId, question.questionId);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(summaryRef);
        const next = applySolutionViewed(
          snapshot.exists ? parse(snapshot.data()) : null,
          question,
          at,
        );
        transaction.set(summaryRef, toDocument(next));
        return next;
      });
    },

    async recordHintsViewed(question, count, at) {
      const summaryRef = ref(question.studentId, question.questionId);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(summaryRef);
        const next = applyHintsViewed(
          snapshot.exists ? parse(snapshot.data()) : null,
          question,
          count,
          at,
        );
        transaction.set(summaryRef, toDocument(next));
        return next;
      });
    },

    async get(studentId, questionId) {
      const snapshot = await ref(studentId, questionId).get();
      return snapshot.exists ? parse(snapshot.data()) : null;
    },

    async deleteForStudent(studentId) {
      for (const collection of [progress, attempts]) {
        // A query per batch, until none are left (500 writes per batch).
        for (;;) {
          const page = await collection
            .where("studentId", "==", studentId)
            .limit(400)
            .get();
          if (page.empty) break;
          const batch = db.batch();
          for (const doc of page.docs) batch.delete(doc.ref);
          await batch.commit();
        }
      }
    },

    async listAttemptsForStudent(studentId) {
      // Equality only, so no composite index is needed; sorted here.
      const snapshot = await attempts.where("studentId", "==", studentId).get();
      return snapshot.docs
        .map((doc): PracticeAttempt => {
          const { assessmentId, ...rest } = storedAttempt.parse(doc.data());
          return assessmentId === undefined ? rest : { ...rest, assessmentId };
        })
        .sort((a, b) => a.at.getTime() - b.at.getTime());
    },

    async listForStudent(studentId) {
      const snapshot = await progress.where("studentId", "==", studentId).get();
      return snapshot.docs.map((doc) => parse(doc.data()));
    },
  };
}
