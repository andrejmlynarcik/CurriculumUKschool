import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { assessmentRules } from "@/modules/exam-preparation/assessments";
import {
  examRules,
  isoDay,
  type ExamSchedule,
  type ExamScheduleRepository,
  type ExamSettings,
} from "@/modules/exam-preparation/exams";

/**
 * Firestore collections (docs/DATA_MODEL.md, ADR-017). Server only: the
 * security rules deny every client read and write.
 */
export const examCollections = {
  examSchedules: "examSchedules",
  examSettings: "examSettings",
} as const;

const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());

// Stored documents are validated on read rather than trusted.
const storedExam = z.object({
  studentId: z.string().min(1),
  subjectId: z.string().min(1),
  topicIds: z.array(z.string().min(1)).min(1),
  date: isoDay,
  name: z.string().max(examRules.nameMaxLength).nullable(),
  createdBy: z.object({
    role: z.enum(["parent", "student"]),
    uid: z.string().min(1),
  }),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const storedSettings = z
  .object({
    studentId: z.string().min(1),
    // Absent in settings saved before ADR-018.
    studentMayEdit: z.boolean().default(false),
    extraTimePercent: z
      .union(assessmentRules.extraTimeOptions.map((n) => z.literal(n)))
      .default(0),
    // Absent in settings saved before ADR-021.
    extraTimeConsentAt: timestamp.nullable().default(null),
    updatedAt: timestamp,
  })
  // Extra time saved without the parent's consent is never applied
  // (ADR-021): it reads as none until a parent sets it again.
  .transform((settings) =>
    settings.extraTimePercent > 0 && settings.extraTimeConsentAt === null
      ? { ...settings, extraTimePercent: 0 as const }
      : settings,
  );

function parseExam(id: string, data: unknown): ExamSchedule {
  return { id, ...storedExam.parse(data) };
}

export function createFirestoreExamSchedules(
  db: Firestore,
): ExamScheduleRepository {
  const exams = db.collection(examCollections.examSchedules);
  const settings = db.collection(examCollections.examSettings);

  async function getSettings(studentId: string): Promise<ExamSettings> {
    const snapshot = await settings.doc(studentId).get();
    return snapshot.exists
      ? storedSettings.parse(snapshot.data())
      : {
          studentId,
          studentMayEdit: false,
          extraTimePercent: 0,
          extraTimeConsentAt: null,
          updatedAt: null,
        };
  }

  /** Merges one setting into the document, keeping the others. */
  async function change(
    studentId: string,
    changes:
      | { studentMayEdit: boolean }
      | { extraTimePercent: number; extraTimeConsentAt: Timestamp | null },
    at: Date,
  ) {
    await settings
      .doc(studentId)
      .set(
        { studentId, ...changes, updatedAt: Timestamp.fromDate(at) },
        { merge: true },
      );
    return getSettings(studentId);
  }

  async function own(studentId: string, examId: string) {
    if (!/^[A-Za-z0-9]{1,64}$/.test(examId)) return null;
    const snapshot = await exams.doc(examId).get();
    if (!snapshot.exists) return null;
    const exam = parseExam(snapshot.id, snapshot.data());
    return exam.studentId === studentId ? exam : null;
  }

  return {
    async create(exam) {
      const ref = exams.doc();
      await ref.create({
        ...exam,
        topicIds: [...exam.topicIds],
        createdBy: { ...exam.createdBy },
        createdAt: Timestamp.fromDate(exam.createdAt),
        updatedAt: Timestamp.fromDate(exam.updatedAt),
      });
      return { ...exam, id: ref.id, topicIds: [...exam.topicIds] };
    },
    get: own,
    async update(studentId, examId, changes) {
      const exam = await own(studentId, examId);
      if (!exam) return null;
      await exams.doc(examId).update({
        subjectId: changes.subjectId,
        topicIds: [...changes.topicIds],
        date: changes.date,
        name: changes.name,
        updatedAt: Timestamp.fromDate(changes.updatedAt),
      });
      return { ...exam, ...changes, topicIds: [...changes.topicIds] };
    },
    async delete(studentId, examId) {
      if (!(await own(studentId, examId))) return false;
      await exams.doc(examId).delete();
      return true;
    },
    async listForStudent(studentId) {
      // Equality only, so no composite index is needed; sorted here.
      const snapshot = await exams.where("studentId", "==", studentId).get();
      return snapshot.docs
        .map((doc) => parseExam(doc.id, doc.data()))
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.createdAt.getTime() - b.createdAt.getTime(),
        );
    },
    getSettings,
    async setStudentMayEdit(studentId, studentMayEdit, at) {
      return change(studentId, { studentMayEdit }, at);
    },
    async setExtraTime(studentId, extraTimePercent, consentAt, at) {
      return change(
        studentId,
        {
          extraTimePercent,
          extraTimeConsentAt: consentAt && Timestamp.fromDate(consentAt),
        },
        at,
      );
    },
    async deleteForStudent(studentId) {
      // A query per batch, until none are left (500 writes per batch).
      for (;;) {
        const page = await exams
          .where("studentId", "==", studentId)
          .limit(400)
          .get();
        if (page.empty) break;
        const batch = db.batch();
        for (const doc of page.docs) batch.delete(doc.ref);
        await batch.commit();
      }
      await settings.doc(studentId).delete();
    },
  };
}
