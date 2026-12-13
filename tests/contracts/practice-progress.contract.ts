import { beforeEach, describe, expect, it } from "vitest";

import type {
  PracticeAttempt,
  PracticeProgressRepository,
} from "@/modules/assessment/progress";

const start = new Date("2026-12-05T10:00:00Z");
const at = (minutes: number) => new Date(start.getTime() + minutes * 60_000);

function attempt(overrides: Partial<PracticeAttempt> = {}): PracticeAttempt {
  return {
    studentId: "student-1",
    questionId: "ALG-001-Q001",
    questionVersion: 1,
    objectiveId: "ALG-001",
    result: "correct",
    support: "independent",
    at: start,
    ...overrides,
  };
}

/** Behaviour every PracticeProgressRepository must have. */
export function describePracticeProgressContract(
  name: string,
  setup: () => Promise<PracticeProgressRepository>,
) {
  describe(`${name} practice progress`, () => {
    let repository: PracticeProgressRepository;

    beforeEach(async () => {
      repository = await setup();
    });

    it("has nothing for a student who has not practised", async () => {
      expect(await repository.get("student-1", "ALG-001-Q001")).toBeNull();
      expect(await repository.listForStudent("student-1")).toEqual([]);
    });

    it("counts attempts and keeps the least help used in a correct answer", async () => {
      await repository.recordAttempt(
        attempt({ result: "incorrect", support: "independent", at: at(0) }),
      );
      await repository.recordAttempt(
        attempt({ result: "correct", support: "with_hints", at: at(1) }),
      );
      await repository.recordAttempt(
        attempt({ result: "correct", support: "independent", at: at(2) }),
      );
      const last = await repository.recordAttempt(
        attempt({ result: "correct", support: "with_hints", at: at(3) }),
      );
      const expected = {
        studentId: "student-1",
        questionId: "ALG-001-Q001",
        objectiveId: "ALG-001",
        attempts: 4,
        bestCorrectSupport: "independent",
        hintsViewed: 0,
        solutionViewed: false,
        lastPractisedAt: at(3),
      };
      expect(last).toEqual(expected);
      expect(await repository.get("student-1", "ALG-001-Q001")).toEqual(
        expected,
      );
    });

    it("does not count a wrong answer as correct", async () => {
      await repository.recordAttempt(attempt({ result: "incorrect" }));
      expect(
        (await repository.get("student-1", "ALG-001-Q001"))?.bestCorrectSupport,
      ).toBeNull();
    });

    it("remembers that the solution was viewed", async () => {
      const ref = {
        studentId: "student-1",
        questionId: "ALG-001-Q002",
        objectiveId: "ALG-001",
      };
      const viewed = await repository.recordSolutionViewed(ref, at(5));
      expect(viewed).toMatchObject({
        ...ref,
        attempts: 0,
        bestCorrectSupport: null,
        solutionViewed: true,
      });
      await repository.recordAttempt(
        attempt({
          questionId: "ALG-001-Q002",
          support: "after_worked_example",
          at: at(6),
        }),
      );
      expect(await repository.get("student-1", "ALG-001-Q002")).toMatchObject({
        attempts: 1,
        solutionViewed: true,
        bestCorrectSupport: "after_worked_example",
      });
    });

    it("counts the hints viewed and never lowers the count", async () => {
      const ref = {
        studentId: "student-1",
        questionId: "ALG-001-Q003",
        objectiveId: "ALG-001",
      };
      expect(await repository.recordHintsViewed(ref, 1, at(1))).toMatchObject({
        ...ref,
        attempts: 0,
        hintsViewed: 1,
        lastPractisedAt: at(1),
      });
      await repository.recordHintsViewed(ref, 2, at(2));
      await repository.recordHintsViewed(ref, 1, at(3));
      await repository.recordAttempt(
        attempt({
          questionId: "ALG-001-Q003",
          support: "with_hints",
          at: at(4),
        }),
      );
      expect(await repository.get("student-1", "ALG-001-Q003")).toMatchObject({
        attempts: 1,
        hintsViewed: 2,
        solutionViewed: false,
        bestCorrectSupport: "with_hints",
      });
    });

    it("lists one student's attempts, oldest first", async () => {
      await repository.recordAttempt(
        attempt({ result: "correct", support: "independent", at: at(2) }),
      );
      await repository.recordAttempt(attempt({ studentId: "student-2" }));
      await repository.recordAttempt(
        attempt({ result: "incorrect", support: "with_hints", at: at(1) }),
      );

      const listed = await repository.listAttemptsForStudent("student-1");
      expect(listed.map((entry) => [entry.result, entry.at])).toEqual([
        ["incorrect", at(1)],
        ["correct", at(2)],
      ]);
      expect(listed[0]).toEqual(
        attempt({ result: "incorrect", support: "with_hints", at: at(1) }),
      );
      expect(await repository.listAttemptsForStudent("student-3")).toEqual([]);
    });

    it("keeps the assessment an answer was given in, and none for practice (ADR-018)", async () => {
      await repository.recordAttempt(attempt({ at: at(1) }));
      await repository.recordAttempt(
        attempt({ assessmentId: "assessment-1", at: at(2) }),
      );
      const [practice, timed] =
        await repository.listAttemptsForStudent("student-1");
      expect(practice).toEqual(attempt({ at: at(1) }));
      expect(practice).not.toHaveProperty("assessmentId");
      expect(timed).toEqual(
        attempt({ assessmentId: "assessment-1", at: at(2) }),
      );
    });

    it("deletes all of one student's evidence", async () => {
      await repository.recordAttempt(attempt({ studentId: "student-1" }));
      await repository.recordSolutionViewed(
        {
          studentId: "student-1",
          questionId: "ALG-001-Q002",
          objectiveId: "ALG-001",
        },
        start,
      );
      await repository.recordAttempt(attempt({ studentId: "student-2" }));

      await repository.deleteForStudent("student-1");

      expect(await repository.listForStudent("student-1")).toEqual([]);
      expect(await repository.listForStudent("student-2")).toHaveLength(1);
      expect(await repository.listAttemptsForStudent("student-1")).toEqual([]);
      expect(await repository.listAttemptsForStudent("student-2")).toHaveLength(
        1,
      );
    });

    it("keeps students apart", async () => {
      await repository.recordAttempt(attempt({ studentId: "student-1" }));
      await repository.recordAttempt(
        attempt({ studentId: "student-2", questionId: "ALG-001-Q003" }),
      );
      const listed = await repository.listForStudent("student-1");
      expect(listed.map((record) => record.questionId)).toEqual([
        "ALG-001-Q001",
      ]);
      expect(await repository.get("student-2", "ALG-001-Q001")).toBeNull();
    });
  });
}
