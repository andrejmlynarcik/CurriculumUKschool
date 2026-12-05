import { beforeEach, describe, expect, it } from "vitest";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  createFirestoreCurriculumStore,
  curriculumCollection,
} from "@/infrastructure/curriculum/firestore-store";
import { hashItem, type CurriculumItem } from "@/modules/curriculum/versioning";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

function lesson(version: number, title: string): CurriculumItem {
  const item = {
    kind: "lesson" as const,
    id: "ALG-004-L01",
    version,
    data: { id: "ALG-004-L01", title, review: { notes: "ok" } },
    body: "# Two-step equations\n\nUndo the steps in reverse.",
  };
  return { ...item, contentHash: hashItem(item) };
}

const now = new Date("2026-12-05T12:00:00Z");

describe("Firestore curriculum store", () => {
  beforeEach(async () => {
    await db().recursiveDelete(db().collection(curriculumCollection));
  });

  it("stores the current version and archives every version", async () => {
    const store = createFirestoreCurriculumStore(db());
    await store.save([lesson(1, "First")], now);
    await store.save([lesson(2, "Second")], now);

    expect(await store.listCurrent()).toEqual([lesson(2, "Second")]);
    const versions = await db()
      .collection(`${curriculumCollection}/lesson_ALG-004-L01/versions`)
      .get();
    expect(versions.docs.map((doc) => [doc.id, doc.get("data.title")])).toEqual(
      [
        ["1", "First"],
        ["2", "Second"],
      ],
    );
  });

  it("never overwrites an archived version", async () => {
    const store = createFirestoreCurriculumStore(db());
    await store.save([lesson(1, "First")], now);

    await expect(store.save([lesson(1, "Changed")], now)).rejects.toThrow();
    expect(await store.listCurrent()).toEqual([lesson(1, "First")]);
  });
});
