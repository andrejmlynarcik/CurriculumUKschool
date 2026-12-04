import { beforeEach, describe, expect, it } from "vitest";

import { UsernameTakenError } from "@/modules/identity/errors";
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

    it("lets only one of two simultaneous creates claim a username", async () => {
      const results = await Promise.allSettled([
        repos.studentProfiles.create(newStudent),
        repos.studentProfiles.create({ ...newStudent, displayName: "Sam" }),
      ]);

      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const rejected = results.find((r) => r.status === "rejected");
      expect(rejected?.reason).toBeInstanceOf(UsernameTakenError);
    });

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
  });
}
