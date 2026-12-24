import { beforeEach, describe, expect, it } from "vitest";

import type {
  ExamScheduleRepository,
  NewExam,
} from "@/modules/exam-preparation/exams";

const at = new Date("2026-12-12T10:00:00Z");

function exam(overrides: Partial<NewExam> = {}): NewExam {
  return {
    studentId: "student-1",
    subjectId: "mathematics",
    topicIds: ["algebra"],
    date: "2027-03-15",
    name: "Spring test",
    createdBy: { role: "parent", uid: "parent-1" },
    createdAt: at,
    updatedAt: at,
    ...overrides,
  };
}

/** Behaviour every ExamScheduleRepository must have (ADR-017). */
export function describeExamSchedulesContract(
  name: string,
  setup: () => Promise<ExamScheduleRepository>,
) {
  describe(`${name} exam schedules`, () => {
    let repository: ExamScheduleRepository;

    beforeEach(async () => {
      repository = await setup();
    });

    it("has no exams and student editing off at first", async () => {
      expect(await repository.listForStudent("student-1")).toEqual([]);
      expect(await repository.getSettings("student-1")).toEqual({
        studentId: "student-1",
        studentMayEdit: false,
        extraTimePercent: 0,
        extraTimeConsentAt: null,
        extraTimeAgreedAt: null,
        updatedAt: null,
      });
    });

    it("stores an exam and reads it back", async () => {
      const created = await repository.create(exam());
      expect(created.id).toMatch(/^[A-Za-z0-9-]+$/);
      expect(await repository.get("student-1", created.id)).toEqual({
        ...exam(),
        id: created.id,
      });
    });

    it("lists a student's exams soonest first, and no one else's", async () => {
      await repository.create(exam({ date: "2027-05-01", name: "Later" }));
      await repository.create(exam({ date: "2027-01-10", name: "Sooner" }));
      await repository.create(exam({ studentId: "student-2" }));
      const names = (await repository.listForStudent("student-1")).map(
        (e) => e.name,
      );
      expect(names).toEqual(["Sooner", "Later"]);
    });

    it("never gives or changes an exam through another student", async () => {
      const created = await repository.create(exam());
      expect(await repository.get("student-2", created.id)).toBeNull();
      expect(
        await repository.update("student-2", created.id, {
          subjectId: "mathematics",
          topicIds: ["sequences"],
          date: "2027-04-01",
          name: null,
          updatedAt: at,
        }),
      ).toBeNull();
      expect(await repository.delete("student-2", created.id)).toBe(false);
      expect(await repository.get("student-1", created.id)).not.toBeNull();
    });

    it("updates and deletes an exam", async () => {
      const created = await repository.create(exam());
      const later = new Date("2026-12-13T09:00:00Z");
      const updated = await repository.update("student-1", created.id, {
        subjectId: "mathematics",
        topicIds: ["algebra", "sequences"],
        date: "2027-04-01",
        name: null,
        updatedAt: later,
      });
      expect(updated).toMatchObject({
        topicIds: ["algebra", "sequences"],
        date: "2027-04-01",
        name: null,
        createdBy: { role: "parent", uid: "parent-1" },
        updatedAt: later,
      });
      expect(await repository.get("student-1", created.id)).toEqual(updated);

      expect(await repository.delete("student-1", created.id)).toBe(true);
      expect(await repository.get("student-1", created.id)).toBeNull();
      expect(await repository.delete("student-1", created.id)).toBe(false);
    });

    it("answers unknown exam IDs with nothing", async () => {
      expect(await repository.get("student-1", "missing")).toBeNull();
      expect(await repository.delete("student-1", "missing")).toBe(false);
    });

    it("turns student editing on and off", async () => {
      expect(await repository.setStudentMayEdit("student-1", true, at)).toEqual(
        {
          studentId: "student-1",
          studentMayEdit: true,
          extraTimePercent: 0,
          extraTimeConsentAt: null,
          extraTimeAgreedAt: null,
          updatedAt: at,
        },
      );
      expect((await repository.getSettings("student-1")).studentMayEdit).toBe(
        true,
      );
      expect((await repository.getSettings("student-2")).studentMayEdit).toBe(
        false,
      );
      await repository.setStudentMayEdit("student-1", false, at);
      expect((await repository.getSettings("student-1")).studentMayEdit).toBe(
        false,
      );
    });

    it("sets extra time without changing student editing (ADR-018)", async () => {
      const later = new Date(at.getTime() + 60_000);
      await repository.setStudentMayEdit("student-1", true, at);
      expect(
        await repository.setExtraTime("student-1", 25, later, later),
      ).toEqual({
        studentId: "student-1",
        studentMayEdit: true,
        extraTimePercent: 25,
        extraTimeConsentAt: later,
        extraTimeAgreedAt: null,
        updatedAt: later,
      });
      await repository.setStudentMayEdit("student-1", false, later);
      expect(await repository.getSettings("student-1")).toMatchObject({
        studentMayEdit: false,
        extraTimePercent: 25,
      });
      expect((await repository.getSettings("student-2")).extraTimePercent).toBe(
        0,
      );
    });

    it("withdraws the consent with the extra time (ADR-021)", async () => {
      await repository.setExtraTime("student-1", 50, at, at);
      expect(
        await repository.setExtraTime("student-1", 0, null, at),
      ).toMatchObject({
        extraTimePercent: 0,
        extraTimeConsentAt: null,
      });
    });

    it("ties the student's agreement to the amount set (ADR-025)", async () => {
      const agree = (percent: 0 | 25 | 50, when: Date | null = at) =>
        repository.setExtraTimeAgreed("student-1", percent, when, at);
      expect(await agree(0)).toBeNull();
      await repository.setExtraTime("student-1", 25, at, at);
      expect(await agree(50)).toBeNull();
      expect(await agree(25)).toMatchObject({
        extraTimePercent: 25,
        extraTimeAgreedAt: at,
      });

      // Other settings, or the same amount again, keep it.
      await repository.setStudentMayEdit("student-1", true, at);
      await repository.setExtraTime("student-1", 25, at, at);
      expect(await repository.getSettings("student-1")).toMatchObject({
        studentMayEdit: true,
        extraTimeAgreedAt: at,
      });

      // A new amount asks again; and the student can stop.
      await repository.setExtraTime("student-1", 50, at, at);
      expect(
        (await repository.getSettings("student-1")).extraTimeAgreedAt,
      ).toBeNull();
      await agree(50);
      expect(await agree(50, null)).toMatchObject({
        extraTimePercent: 50,
        extraTimeAgreedAt: null,
      });
    });

    it("deletes every exam and setting of one student only", async () => {
      await repository.create(exam());
      await repository.create(exam({ date: "2027-06-01" }));
      const kept = await repository.create(exam({ studentId: "student-2" }));
      await repository.setStudentMayEdit("student-1", true, at);

      await repository.deleteForStudent("student-1");

      expect(await repository.listForStudent("student-1")).toEqual([]);
      expect((await repository.getSettings("student-1")).studentMayEdit).toBe(
        false,
      );
      expect(await repository.get("student-2", kept.id)).not.toBeNull();
    });
  });
}
