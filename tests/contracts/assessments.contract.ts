import { beforeEach, describe, expect, it } from "vitest";

import type {
  AssessmentRepository,
  NewAssessment,
} from "@/modules/exam-preparation/assessments";

const start = new Date("2026-12-13T10:00:00Z");
const minutes = (n: number) => new Date(start.getTime() + n * 60_000);

function assessment(overrides: Partial<NewAssessment> = {}): NewAssessment {
  return {
    studentId: "student-1",
    kind: "topic_check",
    subjectId: "mathematics",
    topicIds: ["algebra"],
    examId: null,
    questions: [
      {
        questionId: "ALG-001-Q001",
        questionVersion: 1,
        objectiveId: "ALG-001",
      },
      {
        questionId: "ALG-002-Q001",
        questionVersion: 2,
        objectiveId: "ALG-002",
      },
    ],
    startedAt: start,
    endsAt: minutes(3),
    finishedAt: null,
    results: {},
    ...overrides,
  };
}

/** Behaviour every AssessmentRepository must have (ADR-018). */
export function describeAssessmentsContract(
  name: string,
  setup: () => Promise<AssessmentRepository>,
) {
  describe(`${name} assessments`, () => {
    let repository: AssessmentRepository;

    beforeEach(async () => {
      repository = await setup();
    });

    it("stores an assessment and reads it back for its student only", async () => {
      const created = await repository.create(assessment());
      expect(created.id).toMatch(/^[A-Za-z0-9-]+$/);
      expect(await repository.get("student-1", created.id)).toEqual({
        ...assessment(),
        id: created.id,
      });
      expect(await repository.get("student-2", created.id)).toBeNull();
      expect(await repository.get("student-1", "no-such-id")).toBeNull();
      expect(await repository.get("student-1", "../escape")).toBeNull();
    });

    it("finds the assessment in progress, and none once finished", async () => {
      expect(await repository.findInProgress("student-1")).toBeNull();
      const created = await repository.create(assessment());
      await repository.create(
        assessment({ finishedAt: minutes(-1), startedAt: minutes(-5) }),
      );
      expect((await repository.findInProgress("student-1"))?.id).toBe(
        created.id,
      );
      expect(await repository.findInProgress("student-2")).toBeNull();
      await repository.finish("student-1", created.id, minutes(2));
      expect(await repository.findInProgress("student-1")).toBeNull();
    });

    it("saves and replaces results while time allows", async () => {
      const { id } = await repository.create(assessment());
      const save = (
        questionId: string,
        result: "correct" | "incorrect",
        at: Date,
      ) =>
        repository.saveResult(
          "student-1",
          id,
          questionId,
          { result, answeredAt: at },
          minutes(3.5),
        );

      expect(await save("ALG-001-Q001", "incorrect", minutes(1))).toBe("saved");
      expect(await save("ALG-001-Q001", "correct", minutes(2))).toBe("saved");
      expect(await save("ALG-002-Q001", "correct", minutes(4))).toBe("time_up");
      expect(await save("ALG-009-Q001", "correct", minutes(1))).toBe(
        "not_in_assessment",
      );
      expect(
        await repository.saveResult(
          "student-2",
          id,
          "ALG-001-Q001",
          { result: "correct", answeredAt: minutes(1) },
          minutes(3.5),
        ),
      ).toBe("not_found");

      expect((await repository.get("student-1", id))?.results).toEqual({
        "ALG-001-Q001": { result: "correct", answeredAt: minutes(2) },
      });
    });

    it("finishes once, and refuses results after", async () => {
      const { id } = await repository.create(assessment());
      const first = await repository.finish("student-1", id, minutes(2));
      expect(first?.justFinished).toBe(true);
      expect(first?.assessment.finishedAt).toEqual(minutes(2));

      const second = await repository.finish("student-1", id, minutes(3));
      expect(second?.justFinished).toBe(false);
      expect(second?.assessment.finishedAt).toEqual(minutes(2));

      expect(await repository.finish("student-2", id, minutes(3))).toBeNull();
      expect(
        await repository.saveResult(
          "student-1",
          id,
          "ALG-001-Q001",
          { result: "correct", answeredAt: minutes(2.5) },
          minutes(3.5),
        ),
      ).toBe("finished");
    });

    it("lists a student's assessments newest first, up to a limit", async () => {
      await repository.create(assessment({ startedAt: minutes(-60) }));
      await repository.create(assessment({ startedAt: minutes(0) }));
      await repository.create(assessment({ startedAt: minutes(-30) }));
      await repository.create(assessment({ studentId: "student-2" }));
      const listed = await repository.listForStudent("student-1", 2);
      expect(listed.map((a) => a.startedAt)).toEqual([
        minutes(0),
        minutes(-30),
      ]);
    });

    it("deletes all of one student's assessments", async () => {
      await repository.create(assessment());
      await repository.create(assessment({ finishedAt: minutes(1) }));
      const other = await repository.create(
        assessment({ studentId: "student-2" }),
      );
      await repository.deleteForStudent("student-1");
      expect(await repository.listForStudent("student-1", 10)).toEqual([]);
      expect(await repository.get("student-2", other.id)).not.toBeNull();
    });
  });
}
