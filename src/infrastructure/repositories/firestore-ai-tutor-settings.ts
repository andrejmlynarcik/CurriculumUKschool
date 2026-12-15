import "server-only";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  type AiTutorSettingsRepository,
  defaultAiTutorSettings,
} from "@/modules/ai-tutor/settings";

/** Server-only collection: security rules deny all client access. */
export const aiTutorSettingsCollection = "aiTutorSettings";

const stored = z.object({
  studentId: z.string(),
  tutorOn: z.boolean(),
  updatedAt: z.instanceof(Timestamp),
});

/** One document per student: `aiTutorSettings/{studentId}`. */
export function createFirestoreAiTutorSettings(
  db: Firestore,
): AiTutorSettingsRepository {
  const settings = db.collection(aiTutorSettingsCollection);
  return {
    async get(studentId) {
      const snapshot = await settings.doc(studentId).get();
      if (!snapshot.exists) return { ...defaultAiTutorSettings };
      const data = stored.parse(snapshot.data());
      return { tutorOn: data.tutorOn, updatedAt: data.updatedAt.toDate() };
    },
    async setTutorOn(studentId, tutorOn, at) {
      await settings
        .doc(studentId)
        .set({ studentId, tutorOn, updatedAt: Timestamp.fromDate(at) });
      return { tutorOn, updatedAt: at };
    },
    async deleteForStudent(studentId) {
      await settings.doc(studentId).delete();
    },
  };
}
