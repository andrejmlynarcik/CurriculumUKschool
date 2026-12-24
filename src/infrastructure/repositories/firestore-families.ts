import "server-only";
import { createHash } from "node:crypto";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import type { Family, FamilyRepository } from "@/modules/identity/families";

/** Server-only collection: security rules deny all client access. */
export const familiesCollection = "families";

const timestamp = z.instanceof(Timestamp).transform((t) => t.toDate());

const stored = z.object({
  email: z.string().min(1),
  invitedAt: timestamp.nullable(),
  signedUp: z.object({ uid: z.string().min(1), at: timestamp }).nullable(),
  check: z.object({ note: z.string(), at: timestamp }).nullable(),
});

/** A document ID made from the address, which may hold any character. */
function idOf(email: string) {
  return createHash("sha256").update(email).digest("hex");
}

/** One document per email address: `families/{sha256(email)}`. */
export function createFirestoreFamilies(db: Firestore): FamilyRepository {
  const families = db.collection(familiesCollection);
  const forParent = (parentUid: string) =>
    families.where("signedUp.uid", "==", parentUid);

  /** Reads and writes in one transaction, so no change is lost. */
  function change(
    email: string,
    decide: (current: Family | null) => Omit<Family, "email">,
  ): Promise<Family> {
    const ref = families.doc(idOf(email));
    return db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const next = {
        email,
        ...decide(snapshot.exists ? stored.parse(snapshot.data()) : null),
      };
      transaction.set(ref, {
        email,
        invitedAt: next.invitedAt && Timestamp.fromDate(next.invitedAt),
        signedUp: next.signedUp && {
          uid: next.signedUp.uid,
          at: Timestamp.fromDate(next.signedUp.at),
        },
        check: next.check && {
          note: next.check.note,
          at: Timestamp.fromDate(next.check.at),
        },
      });
      return next;
    });
  }

  return {
    async getByParent(parentUid) {
      const [doc] = (await forParent(parentUid).limit(1).get()).docs;
      return doc ? stored.parse(doc.data()) : null;
    },
    async get(email) {
      const snapshot = await families.doc(idOf(email)).get();
      return snapshot.exists ? stored.parse(snapshot.data()) : null;
    },
    async list() {
      const snapshot = await families.orderBy("email").get();
      return snapshot.docs.map((doc) => stored.parse(doc.data()));
    },
    recordCheck(email, note, at) {
      return change(email, (known) => ({
        invitedAt: known ? known.invitedAt : at,
        signedUp: known?.signedUp ?? null,
        check: { note, at },
      }));
    },
    recordSignUp(email, uid, at) {
      return change(email, (known) => ({
        invitedAt: known?.invitedAt ?? null,
        signedUp: known?.signedUp?.uid === uid ? known.signedUp : { uid, at },
        check: known?.check ?? null,
      }));
    },
    withdraw(email) {
      const ref = families.doc(idOf(email));
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists || stored.parse(snapshot.data()).signedUp) {
          return false;
        }
        transaction.delete(ref);
        return true;
      });
    },
    async deleteForParent(parentUid) {
      const { docs } = await forParent(parentUid).get();
      await Promise.all(docs.map((doc) => doc.ref.delete()));
    },
  };
}
