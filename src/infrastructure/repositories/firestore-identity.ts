import "server-only";
import {
  FieldValue,
  Timestamp,
  type DocumentSnapshot,
  type Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

import { UsernameTakenError } from "@/modules/identity/errors";
import { unthrottled, type ThrottleState } from "@/modules/identity/pin";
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
  studentCredentials: "studentCredentials",
} as const;

// Stored documents are validated on read rather than trusted.
const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());

const storedProfile = z
  .object({
    username,
    displayName,
    yearGroup,
    createdAt: timestamp,
    // Absent in profiles saved before ADR-021: active since creation.
    activeAt: timestamp.optional(),
  })
  .transform(({ activeAt, ...profile }) => ({
    ...profile,
    activeAt: activeAt ?? profile.createdAt,
  }));

const storedUsername = z.object({ studentId: entityId });

const storedLink = z.object({
  parentUid: entityId,
  studentId: entityId,
  createdAt: timestamp,
});

const storedCredential = z.object({
  pinHash: z.string().min(1),
  failedAttempts: z.number().int().min(0),
  lockedUntil: timestamp.nullable(),
  lockouts: z.number().int().min(0),
});

function throttleFields(state: ThrottleState) {
  return {
    failedAttempts: state.failedAttempts,
    lockedUntil: state.lockedUntil
      ? Timestamp.fromDate(state.lockedUntil)
      : null,
    lockouts: state.lockouts,
    updatedAt: FieldValue.serverTimestamp(),
  };
}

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
  const credentials = db.collection(identityCollections.studentCredentials);

  function credentialRef(studentId: string) {
    return credentials.doc(entityId.parse(studentId));
  }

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
            activeAt: createdAt,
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

      async delete(studentId) {
        if (!entityId.safeParse(studentId).success) return;
        const profileRef = profiles.doc(studentId);
        await db.runTransaction(async (tx) => {
          const profile = await tx.get(profileRef);
          const studentLinks = await tx.get(
            links.where("studentId", "==", studentId),
          );
          if (profile.exists) {
            const { username: name } = storedProfile.parse(profile.data());
            const usernameRef = usernames.doc(name);
            const reservation = await tx.get(usernameRef);
            // Only the student's own reservation is released.
            if (reservation.get("studentId") === studentId) {
              tx.delete(usernameRef);
            }
          }
          tx.delete(profileRef);
          tx.delete(credentialRef(studentId));
          for (const link of studentLinks.docs) tx.delete(link.ref);
        });
      },

      async markActive(studentId, at) {
        if (!entityId.safeParse(studentId).success) return;
        await profiles
          .doc(studentId)
          .update({ activeAt: Timestamp.fromDate(at) })
          .catch((caught: unknown) => {
            // NOT_FOUND: the student was deleted meanwhile.
            if ((caught as { code?: number }).code !== 5) throw caught;
          });
      },

      async listInactiveSince(before, limit) {
        const cutoff = Timestamp.fromDate(before);
        // Single-field queries only, so no composite index is needed.
        // Profiles saved before ADR-021 have no activeAt: their
        // creation time counts.
        const [active, legacy] = await Promise.all([
          profiles
            .where("activeAt", "<", cutoff)
            .orderBy("activeAt")
            .limit(limit)
            .get(),
          profiles
            .where("createdAt", "<", cutoff)
            .orderBy("createdAt")
            .limit(limit)
            .get(),
        ]);
        const found = new Map<string, StudentProfile>();
        for (const doc of [...active.docs, ...legacy.docs]) {
          const profile = toProfile(doc);
          if (profile && profile.activeAt < before)
            found.set(profile.id, profile);
        }
        return [...found.values()]
          .sort((a, b) => a.activeAt.getTime() - b.activeAt.getTime())
          .slice(0, limit);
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

    studentCredentials: {
      async setPin(studentId, pinHash) {
        await credentialRef(studentId).set({
          pinHash,
          ...throttleFields(unthrottled),
        });
      },

      async reserveAttempt(studentId, decide) {
        if (!entityId.safeParse(studentId).success) return null;
        const ref = credentialRef(studentId);
        return db.runTransaction(async (tx) => {
          const snapshot = await tx.get(ref);
          if (!snapshot.exists) return null;
          const { pinHash, ...state } = storedCredential.parse(snapshot.data());
          const decision = decide(state);
          if (!decision.allowed) return decision;
          tx.update(ref, throttleFields(decision.next));
          return { allowed: true as const, pinHash };
        });
      },

      async recordSuccess(studentId) {
        await credentialRef(studentId).update(throttleFields(unthrottled));
      },
    },
  };
}
