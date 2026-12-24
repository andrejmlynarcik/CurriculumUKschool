import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  type AiTutorSettings,
  type AiTutorSettingsRepository,
  defaultAiTutorSettings,
} from "@/modules/ai-tutor/settings";

/** Server-only collection: security rules deny all client access. */
export const aiTutorSettingsCollection = "aiTutorSettings";

const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());

const stored = z.object({
  studentId: z.string(),
  tutorOn: z.boolean(),
  // Absent in settings saved before ADR-025: the student is asked.
  studentAgreedAt: timestamp.nullable().default(null),
  updatedAt: timestamp,
});

/** One document per student: `aiTutorSettings/{studentId}`. */
export function createFirestoreAiTutorSettings(
  db: Firestore,
): AiTutorSettingsRepository {
  const settings = db.collection(aiTutorSettingsCollection);

  function read(data: unknown): AiTutorSettings {
    if (data === undefined) return { ...defaultAiTutorSettings };
    const { tutorOn, studentAgreedAt, updatedAt } = stored.parse(data);
    return { tutorOn, studentAgreedAt, updatedAt };
  }

  /**
   * Reads and writes in one transaction, so a student's agreement can't
   * survive a parent turning the tutor off at the same moment.
   */
  function change(
    studentId: string,
    at: Date,
    decide: (
      current: AiTutorSettings,
    ) => Omit<AiTutorSettings, "updatedAt"> | null,
  ): Promise<AiTutorSettings | null> {
    const ref = settings.doc(studentId);
    return db.runTransaction(async (transaction) => {
      const next = decide(read((await transaction.get(ref)).data()));
      if (!next) return null;
      transaction.set(ref, {
        studentId,
        tutorOn: next.tutorOn,
        studentAgreedAt:
          next.studentAgreedAt && Timestamp.fromDate(next.studentAgreedAt),
        updatedAt: Timestamp.fromDate(at),
      });
      return { ...next, updatedAt: at };
    });
  }

  return {
    async get(studentId) {
      return read((await settings.doc(studentId).get()).data());
    },
    async setTutorOn(studentId, tutorOn, at) {
      const next = await change(studentId, at, (current) => ({
        tutorOn,
        studentAgreedAt: tutorOn ? current.studentAgreedAt : null,
      }));
      if (!next) throw new Error("the AI tutor switch was not saved");
      return next;
    },
    setStudentAgreed(studentId, agreedAt, at) {
      return change(studentId, at, (current) =>
        agreedAt && !current.tutorOn
          ? null
          : { tutorOn: current.tutorOn, studentAgreedAt: agreedAt },
      );
    },
    async deleteForStudent(studentId) {
      await settings.doc(studentId).delete();
    },
  };
}
