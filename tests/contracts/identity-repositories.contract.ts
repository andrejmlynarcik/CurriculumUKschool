import { beforeEach, describe, expect, it } from "vitest";

import { UsernameTakenError } from "@/modules/identity/errors";
import { decideAttempt, maxFailedAttempts } from "@/modules/identity/pin";
import type { IdentityRepositories } from "@/modules/identity/repositories";

/**
 * Behaviour every IdentityRepositories implementation must have.
 * Run against the in-memory version (unit tests) and Firestore
 * (integration tests against the emulators).
 */
export function describeIdentityRepositoryContract(
  name: string,
  setup: () => Promise<IdentityRepositories>,
) {
  describe(`${name} identity repositories`, () => {
    let repos: IdentityRepositories;

    beforeEach(async () => {
      repos = await setup();
    });

    const parentUid = "parent-uid-1";
    const newStudent = {
      username: "Maths_Fan",
      displayName: "Alex",
      parentUid,
    };

    it("creates a profile with a normalised username and default year", async () => {
      const profile = await repos.studentProfiles.create(newStudent);

      expect(profile).toMatchObject({
        username: "maths_fan",
        displayName: "Alex",
        yearGroup: 8,
      });
      expect(profile.id).toMatch(/^[A-Za-z0-9-]+$/);
      expect(profile.createdAt).toBeInstanceOf(Date);
      expect(await repos.studentProfiles.getById(profile.id)).toEqual(profile);
    });

    it("finds a profile by username, ignoring case and spaces", async () => {
      const profile = await repos.studentProfiles.create(newStudent);

      expect(await repos.studentProfiles.getByUsername(" MATHS_fan ")).toEqual(
        profile,
      );
    });

    it("returns null for unknown or invalid identifiers", async () => {
      expect(await repos.studentProfiles.getById("missing")).toBeNull();
      expect(await repos.studentProfiles.getByUsername("nobody")).toBeNull();
      expect(await repos.studentProfiles.getByUsername("../x")).toBeNull();
    });

    it("rejects invalid input without writing anything", async () => {
      await expect(
        repos.studentProfiles.create({ ...newStudent, username: "a" }),
      ).rejects.toThrow();
      await expect(
        repos.studentProfiles.create({ ...newStudent, parentUid: "a/b" }),
      ).rejects.toThrow();

      expect(await repos.parentStudentLinks.listForParent(parentUid)).toEqual(
        [],
      );
    });

    it("refuses a username that is already taken, in any case", async () => {
      await repos.studentProfiles.create(newStudent);

      await expect(
        repos.studentProfiles.create({
          ...newStudent,
          username: "MATHS_FAN",
          parentUid: "parent-uid-2",
        }),
      ).rejects.toBeInstanceOf(UsernameTakenError);
      expect(
        await repos.parentStudentLinks.listForParent("parent-uid-2"),
      ).toEqual([]);
    });

    // Firestore retries contending transactions; the emulator is slow at it.
    it(
      "lets only one of two simultaneous creates claim a username",
      { timeout: 60_000 },
      async () => {
        const results = await Promise.allSettled([
          repos.studentProfiles.create(newStudent),
          repos.studentProfiles.create({ ...newStudent, displayName: "Sam" }),
        ]);

        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        const rejected = results.find((r) => r.status === "rejected");
        expect(rejected?.reason).toBeInstanceOf(UsernameTakenError);
      },
    );

    it("links the new student to the parent who created it", async () => {
      const profile = await repos.studentProfiles.create(newStudent);

      expect(
        await repos.parentStudentLinks.isLinked(parentUid, profile.id),
      ).toBe(true);
      expect(await repos.parentStudentLinks.listForParent(parentUid)).toEqual([
        {
          parentUid,
          studentId: profile.id,
          createdAt: expect.any(Date) as unknown,
        },
      ]);
    });

    it("does not link the student to anyone else", async () => {
      const profile = await repos.studentProfiles.create(newStudent);

      expect(
        await repos.parentStudentLinks.isLinked("parent-uid-2", profile.id),
      ).toBe(false);
      expect(await repos.parentStudentLinks.isLinked(parentUid, "other")).toBe(
        false,
      );
      expect(await repos.parentStudentLinks.isLinked("a/b", profile.id)).toBe(
        false,
      );
      expect(
        await repos.parentStudentLinks.listForParent("parent-uid-2"),
      ).toEqual([]);
    });

    it("lists every student linked to a parent", async () => {
      const first = await repos.studentProfiles.create(newStudent);
      const second = await repos.studentProfiles.create({
        ...newStudent,
        username: "science_star",
      });

      const linked = await repos.parentStudentLinks.listForParent(parentUid);

      expect(linked.map((link) => link.studentId).sort()).toEqual(
        [first.id, second.id].sort(),
      );
    });

    it("deletes a student's profile, username, PIN and links", async () => {
      const profile = await repos.studentProfiles.create(newStudent);
      const other = await repos.studentProfiles.create({
        ...newStudent,
        username: "science_star",
      });
      await repos.studentCredentials.setPin(profile.id, "hash");

      await repos.studentProfiles.delete(profile.id);

      expect(await repos.studentProfiles.getById(profile.id)).toBeNull();
      expect(
        await repos.studentProfiles.getByUsername(newStudent.username),
      ).toBeNull();
      expect(
        await repos.parentStudentLinks.isLinked(parentUid, profile.id),
      ).toBe(false);
      expect(
        await repos.studentCredentials.reserveAttempt(profile.id, () => ({
          allowed: true,
          next: { failedAttempts: 0, lockedUntil: null, lockouts: 0 },
        })),
      ).toBeNull();
      // The username can be used again; other students are untouched.
      await expect(
        repos.studentProfiles.create(newStudent),
      ).resolves.toBeDefined();
      expect(await repos.studentProfiles.getById(other.id)).not.toBeNull();
      // Deleting again, or an unknown student, is not an error.
      await repos.studentProfiles.delete(profile.id);
      await repos.studentProfiles.delete("unknown-student");
    });

    it("starts a profile active from its creation (ADR-021)", async () => {
      const profile = await repos.studentProfiles.create(newStudent);
      expect(profile.activeAt).toEqual(profile.createdAt);
    });

    it("records activity and lists students inactive before a date", async () => {
      const old = await repos.studentProfiles.create(newStudent);
      const older = await repos.studentProfiles.create({
        ...newStudent,
        username: "science_star",
      });
      const recent = await repos.studentProfiles.create({
        ...newStudent,
        username: "word_wizard",
      });
      await repos.studentProfiles.markActive(
        old.id,
        new Date("2025-06-01T10:00:00Z"),
      );
      await repos.studentProfiles.markActive(
        older.id,
        new Date("2025-01-01T10:00:00Z"),
      );
      await repos.studentProfiles.markActive(
        recent.id,
        new Date("2026-11-01T10:00:00Z"),
      );
      expect((await repos.studentProfiles.getById(old.id))?.activeAt).toEqual(
        new Date("2025-06-01T10:00:00Z"),
      );

      const cutoff = new Date("2025-12-01T00:00:00Z");
      const inactive = await repos.studentProfiles.listInactiveSince(
        cutoff,
        10,
      );
      expect(inactive.map((profile) => profile.id)).toEqual([older.id, old.id]);
      expect(
        (await repos.studentProfiles.listInactiveSince(cutoff, 1)).map(
          (profile) => profile.id,
        ),
      ).toEqual([older.id]);
      // An unknown student is not an error.
      await repos.studentProfiles.markActive("unknown-student", cutoff);
    });

    describe("student credentials", () => {
      const now = new Date("2026-12-04T12:00:00Z");
      const decide = (state: Parameters<typeof decideAttempt>[0]) =>
        decideAttempt(state, now);

      it("has no credential until a PIN is set", async () => {
        expect(
          await repos.studentCredentials.reserveAttempt("student-x", decide),
        ).toBeNull();
      });

      it("returns the hash while attempts remain", async () => {
        await repos.studentCredentials.setPin("student-x", "hash-1");

        expect(
          await repos.studentCredentials.reserveAttempt("student-x", decide),
        ).toEqual({ allowed: true, pinHash: "hash-1" });
      });

      it("locks after repeated attempts and unlocks on a new PIN", async () => {
        await repos.studentCredentials.setPin("student-x", "hash-1");
        for (let i = 0; i < maxFailedAttempts; i++) {
          await repos.studentCredentials.reserveAttempt("student-x", decide);
        }

        expect(
          await repos.studentCredentials.reserveAttempt("student-x", decide),
        ).toEqual({
          allowed: false,
          lockedUntil: new Date(now.getTime() + 15 * 60_000),
        });

        await repos.studentCredentials.setPin("student-x", "hash-2");
        expect(
          await repos.studentCredentials.reserveAttempt("student-x", decide),
        ).toEqual({ allowed: true, pinHash: "hash-2" });
      });

      // Firestore retries contending transactions; the emulator is slow at it.
      it(
        "counts simultaneous attempts exactly",
        { timeout: 60_000 },
        async () => {
          await repos.studentCredentials.setPin("student-x", "hash-1");

          const results = await Promise.all(
            Array.from({ length: 8 }, () =>
              repos.studentCredentials.reserveAttempt("student-x", decide),
            ),
          );

          expect(results.filter((r) => r?.allowed)).toHaveLength(
            maxFailedAttempts,
          );
        },
      );

      it("clears failures after a success", async () => {
        await repos.studentCredentials.setPin("student-x", "hash-1");
        for (let i = 0; i < maxFailedAttempts - 1; i++) {
          await repos.studentCredentials.reserveAttempt("student-x", decide);
        }
        await repos.studentCredentials.recordSuccess("student-x");

        for (let i = 0; i < maxFailedAttempts - 1; i++) {
          expect(
            (await repos.studentCredentials.reserveAttempt("student-x", decide))
              ?.allowed,
          ).toBe(true);
        }
      });
    });
  });
}
