import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import { rateLimitCollection } from "@/infrastructure/rate-limit/firestore-rate-limiter";
import { aiUsageCollection } from "@/infrastructure/repositories/firestore-ai-usage";
import { createFirestoreExamSchedules } from "@/infrastructure/repositories/firestore-exams";
import {
  createFirestoreIdentityRepositories,
  identityCollections,
} from "@/infrastructure/repositories/firestore-identity";

import { main } from "../../scripts/student-retention-job";

function db() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Run these tests with `npm run test:emulators`.");
  }
  process.env.FIREBASE_USE_EMULATORS = "true";
  return getAdminFirestore();
}

describe("the student retention job (ADR-021)", () => {
  it("deletes only students inactive for 12 months, with their data", async () => {
    for (const name of Object.values(identityCollections)) {
      await db().recursiveDelete(db().collection(name));
    }
    const repos = createFirestoreIdentityRepositories(db());
    const exams = createFirestoreExamSchedules(db());
    const idle = await repos.studentProfiles.create({
      username: "idle_one",
      displayName: "Idle",
      parentUid: "parent-1",
    });
    const active = await repos.studentProfiles.create({
      username: "busy_one",
      displayName: "Busy",
      parentUid: "parent-1",
    });
    const longAgo = new Date(Date.now() - 400 * 24 * 60 * 60_000);
    await repos.studentProfiles.markActive(idle.id, longAgo);
    await exams.setStudentMayEdit(idle.id, true, longAgo);
    // A profile saved before ADR-021: no activeAt, created long ago.
    const legacy = db().collection(identityCollections.studentProfiles).doc();
    await legacy.set({
      username: "old_timer",
      displayName: "Old",
      yearGroup: 8,
      createdAt: Timestamp.fromDate(longAgo),
    });

    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await main(["--dry-run"])).toBe(0);
    expect(log).toHaveBeenCalledWith(
      "2 student(s) due for deletion; nothing deleted.",
    );
    expect(await repos.studentProfiles.getById(idle.id)).not.toBeNull();

    expect(await main([])).toBe(0);
    expect(log).toHaveBeenCalledWith("2 student(s) deleted (2 found due).");
    log.mockRestore();

    expect(await repos.studentProfiles.getById(idle.id)).toBeNull();
    expect(await repos.studentProfiles.getById(legacy.id)).toBeNull();
    expect(await repos.parentStudentLinks.isLinked("parent-1", idle.id)).toBe(
      false,
    );
    expect((await exams.getSettings(idle.id)).updatedAt).toBeNull();
    expect(await repos.studentProfiles.getById(active.id)).not.toBeNull();
  });

  it("deletes expired rate-limit and AI usage records, and keeps current ones", async () => {
    for (const name of [rateLimitCollection, aiUsageCollection]) {
      await db().recursiveDelete(db().collection(name));
    }
    const past = Timestamp.fromMillis(Date.now() - 60 * 60_000);
    const future = Timestamp.fromMillis(Date.now() + 60 * 60_000);
    const rateLimits = db().collection(rateLimitCollection);
    const aiUsage = db().collection(aiUsageCollection);
    await rateLimits.doc("old").set({ count: 1, expiresAt: past });
    await rateLimits.doc("current").set({ count: 1, expiresAt: future });
    await aiUsage.doc("s_2026-01-01").set({ count: 3, expiresAt: past });
    await aiUsage.doc("s_today").set({ count: 1, expiresAt: future });

    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await main(["--dry-run"])).toBe(0);
    expect(log).toHaveBeenLastCalledWith(
      "2 expired record(s) due for deletion (1 rate-limit, 1 AI usage); nothing deleted.",
    );
    expect((await rateLimits.doc("old").get()).exists).toBe(true);

    expect(await main([])).toBe(0);
    expect(log).toHaveBeenLastCalledWith(
      "2 expired record(s) deleted (1 rate-limit, 1 AI usage).",
    );
    log.mockRestore();

    expect((await rateLimits.doc("old").get()).exists).toBe(false);
    expect((await aiUsage.doc("s_2026-01-01").get()).exists).toBe(false);
    expect((await rateLimits.doc("current").get()).exists).toBe(true);
    expect((await aiUsage.doc("s_today").get()).exists).toBe(true);
  });
});
