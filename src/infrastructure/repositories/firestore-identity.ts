import "server-only";
import {
  FieldValue,
  Timestamp,
  type DocumentSnapshot,
  type Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

import { UsernameTakenError } from "@/modules/identity/errors";
import {
  displayName,
  entityId,
  newStudentProfileSchema,
  parentStudentLinkId,
  username,
  yearGroup,
  type ParentStudentLink,
  type StudentProfile,
} from "@/modules/identity/model";
import type { IdentityRepositories } from "@/modules/identity/repositories";

/** Firestore collection names (docs/DATA_MODEL.md). */
export const identityCollections = {
  studentProfiles: "studentProfiles",
  usernames: "usernames",
  parentStudentLinks: "parentStudentLinks",
} as const;

// Stored documents are validated on read rather than trusted.
const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());

const storedProfile = z.object({
  username,
  displayName,
  yearGroup,
  createdAt: timestamp,
});

const storedUsername = z.object({ studentId: entityId });

const storedLink = z.object({
  parentUid: entityId,
  studentId: entityId,
  createdAt: timestamp,
});

function toProfile(snapshot: DocumentSnapshot): StudentProfile | null {
  if (!snapshot.exists) return null;
  return { id: snapshot.id, ...storedProfile.parse(snapshot.data()) };
}

export function createFirestoreIdentityRepositories(
  db: Firestore,
): IdentityRepositories {
  const profiles = db.collection(identityCollections.studentProfiles);
  const usernames = db.collection(identityCollections.usernames);
  const links = db.collection(identityCollections.parentStudentLinks);

  async function getById(studentId: string) {
    if (!entityId.safeParse(studentId).success) return null;
    return toProfile(await profiles.doc(studentId).get());
  }

  return {
    studentProfiles: {
      async create(input) {
        const data = newStudentProfileSchema.parse(input);
        const profileRef = profiles.doc();
        const usernameRef = usernames.doc(data.username);
        const linkRef = links.doc(
          parentStudentLinkId(data.parentUid, profileRef.id),
        );

        await db.runTransaction(async (tx) => {
          if ((await tx.get(usernameRef)).exists) {
            throw new UsernameTakenError();
          }
          const createdAt = FieldValue.serverTimestamp();
          tx.create(usernameRef, { studentId: profileRef.id });
          tx.create(profileRef, {
            username: data.username,
            displayName: data.displayName,
            yearGroup: data.yearGroup,
            createdAt,
          });
          tx.create(linkRef, {
            parentUid: data.parentUid,
            studentId: profileRef.id,
            createdAt,
          });
        });

        const profile = await getById(profileRef.id);
        if (!profile) throw new Error("Student profile was not saved.");
        return profile;
      },

      getById,

      async getByUsername(name) {
        const parsed = username.safeParse(name);
        if (!parsed.success) return null;
        const reservation = await usernames.doc(parsed.data).get();
        if (!reservation.exists) return null;
        const { studentId } = storedUsername.parse(reservation.data());
        return getById(studentId);
      },
    },

    parentStudentLinks: {
      async isLinked(parentUid, studentId) {
        if (
          !entityId.safeParse(parentUid).success ||
          !entityId.safeParse(studentId).success
        ) {
          return false;
        }
        const snapshot = await links
          .doc(parentStudentLinkId(parentUid, studentId))
          .get();
        if (!snapshot.exists) return false;
        // The document ID alone is not trusted: its fields must agree.
        const link = storedLink.parse(snapshot.data());
        return link.parentUid === parentUid && link.studentId === studentId;
      },

      async listForParent(parentUid): Promise<ParentStudentLink[]> {
        if (!entityId.safeParse(parentUid).success) return [];
        const snapshot = await links.where("parentUid", "==", parentUid).get();
        return snapshot.docs
          .map((doc) => storedLink.parse(doc.data()))
          .sort((a, b) => a.studentId.localeCompare(b.studentId));
      },
    },
  };
}
