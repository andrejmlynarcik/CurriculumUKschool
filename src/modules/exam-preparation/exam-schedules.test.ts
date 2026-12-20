import { beforeEach, describe, expect, it } from "vitest";

import {
  addExam,
  changeExam,
  removeExam,
  setExtraTime,
  setStudentMayEdit,
  type ExamDeps,
} from "./exam-schedules";
import {
  checkExam,
  daysBetween,
  examInputSchema,
  examRules,
  isUpcoming,
} from "./exams";
import { createInMemoryExamSchedules } from "./in-memory-exams";

const parent = { role: "parent" as const, uid: "parent-1" };
const student = { role: "student" as const, uid: "student-1" };
const otherStudent = { role: "student" as const, uid: "student-2" };

const subjects = [
  { id: "mathematics", topics: [{ id: "algebra" }, { id: "sequences" }] },
  { id: "biology", topics: [{ id: "cells" }] },
];

const input = (overrides: Record<string, unknown> = {}) => ({
  subjectId: "mathematics",
  topicIds: ["algebra"],
  date: "2027-01-20",
  name: "Spring test",
  ...overrides,
});

let deps: ExamDeps;

beforeEach(() => {
  deps = {
    exams: createInMemoryExamSchedules(),
    subjects: async () => subjects,
    // 12 December 2026, London.
    now: () => new Date("2026-12-12T10:00:00Z"),
  };
});

describe("exam input", () => {
  it("trims the name and stores an empty one as none", () => {
    expect(examInputSchema.parse(input({ name: "  Mocks  " })).name).toBe(
      "Mocks",
    );
    expect(examInputSchema.parse(input({ name: "   " })).name).toBeNull();
    expect(examInputSchema.parse(input({ name: undefined })).name).toBeNull();
  });

  it("rejects names that are too long or not plain text", () => {
    const long = "x".repeat(examRules.nameMaxLength + 1);
    expect(examInputSchema.safeParse(input({ name: long })).success).toBe(
      false,
    );
    expect(
      examInputSchema.safeParse(input({ name: "Line\nbreak" })).success,
    ).toBe(false);
  });

  it("needs at least one topic, no repeats, and a real date", () => {
    for (const bad of [
      { topicIds: [] },
      { topicIds: ["algebra", "algebra"] },
      { date: "2027-02-30" },
      { date: "20/01/2027" },
      { subjectId: "Mathematics!" },
    ]) {
      expect(examInputSchema.safeParse(input(bad)).success).toBe(false);
    }
  });

  it("checks the subject, topics, date range and number of exams", () => {
    const check = (overrides: Record<string, unknown>, upcoming = 0) =>
      checkExam(examInputSchema.parse(input(overrides)), {
        subjects,
        today: "2026-12-12",
        upcoming,
      });
    expect(check({})).toBeNull();
    expect(check({ subjectId: "physics" })).toBe("unknown_subject");
    expect(check({ topicIds: ["cells"] })).toBe("unknown_topic");
    expect(check({ date: "2026-12-11" })).toBe("date_in_past");
    expect(check({ date: "2026-12-12" })).toBeNull();
    expect(check({ date: "2027-12-13" })).toBeNull(); // 366 days ahead
    expect(check({ date: "2027-12-14" })).toBe("date_too_far");
    expect(check({}, examRules.maxUpcoming)).toBe("too_many_exams");
  });

  it("counts days in calendar dates and keeps exams listed for 7 days after", () => {
    expect(daysBetween("2026-12-12", "2027-01-01")).toBe(20);
    // Across the change to summer time.
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2);
    expect(isUpcoming({ date: "2026-12-05" }, "2026-12-12")).toBe(true);
    expect(isUpcoming({ date: "2026-12-04" }, "2026-12-12")).toBe(false);
  });
});

describe("a parent", () => {
  it("adds, changes and removes exams", async () => {
    const added = await addExam(deps, parent, "student-1", input());
    expect(added).toMatchObject({
      ok: true,
      exam: { createdBy: parent, name: "Spring test", date: "2027-01-20" },
    });
    if (!added.ok) throw new Error("not added");

    const changed = await changeExam(
      deps,
      parent,
      "student-1",
      added.exam.id,
      input({ topicIds: ["algebra", "sequences"], name: "" }),
    );
    expect(changed).toMatchObject({
      ok: true,
      exam: { topicIds: ["algebra", "sequences"], name: null },
    });

    expect(await removeExam(deps, parent, "student-1", added.exam.id)).toEqual({
      ok: true,
    });
    expect(await deps.exams.listForStudent("student-1")).toEqual([]);
  });

  it("gets a reason when an exam does not pass the checks", async () => {
    expect(
      await addExam(deps, parent, "student-1", input({ date: "2026-01-01" })),
    ).toEqual({ ok: false, error: "invalid", problem: "date_in_past" });
    const invalid = await addExam(deps, parent, "student-1", { date: 5 });
    expect(invalid).toMatchObject({
      ok: false,
      error: "invalid",
      problem: null,
    });
  });

  it("cannot add more than the limit of upcoming exams", async () => {
    for (let i = 0; i < examRules.maxUpcoming; i++) {
      expect((await addExam(deps, parent, "student-1", input())).ok).toBe(true);
    }
    expect(await addExam(deps, parent, "student-1", input())).toMatchObject({
      ok: false,
      problem: "too_many_exams",
    });
  });

  it("can still change an exam when the limit is reached", async () => {
    let last = await addExam(deps, parent, "student-1", input());
    for (let i = 1; i < examRules.maxUpcoming; i++) {
      last = await addExam(deps, parent, "student-1", input());
    }
    if (!last.ok) throw new Error("not added");
    const changed = await changeExam(
      deps,
      parent,
      "student-1",
      last.exam.id,
      input({ date: "2027-02-01" }),
    );
    expect(changed.ok).toBe(true);
  });

  it("gets not found for another student's exam", async () => {
    const added = await addExam(deps, parent, "student-2", input());
    if (!added.ok) throw new Error("not added");
    expect(
      await changeExam(deps, parent, "student-1", added.exam.id, input()),
    ).toEqual({ ok: false, error: "not_found" });
    expect(await removeExam(deps, parent, "student-1", added.exam.id)).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});

describe("a student", () => {
  it("cannot add exams until the parent allows it", async () => {
    expect(await addExam(deps, student, "student-1", input())).toEqual({
      ok: false,
      error: "forbidden",
    });
    await setStudentMayEdit(deps, parent, "student-1", true);
    expect((await addExam(deps, student, "student-1", input())).ok).toBe(true);
  });

  it("may not set their own extra time (ADR-018)", async () => {
    expect(await setExtraTime(deps, student, "student-1", 25)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(
      await setExtraTime(deps, parent, "student-1", 25, true),
    ).toMatchObject({
      ok: true,
      settings: { extraTimePercent: 25 },
    });
  });

  it("stores extra time only with the parent's explicit consent (ADR-021)", async () => {
    expect(await setExtraTime(deps, parent, "student-1", 25)).toEqual({
      ok: false,
      error: "consent_required",
    });
    expect((await deps.exams.getSettings("student-1")).extraTimePercent).toBe(
      0,
    );
    const given = await setExtraTime(deps, parent, "student-1", 50, true);
    expect(given).toMatchObject({
      ok: true,
      settings: { extraTimePercent: 50, extraTimeConsentAt: expect.any(Date) },
    });
    // No extra time needs no consent, and withdraws the one given.
    expect(await setExtraTime(deps, parent, "student-1", 0)).toMatchObject({
      ok: true,
      settings: { extraTimePercent: 0, extraTimeConsentAt: null },
    });
  });

  it("may not turn editing on for themself", async () => {
    expect(await setStudentMayEdit(deps, student, "student-1", true)).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect((await deps.exams.getSettings("student-1")).studentMayEdit).toBe(
      false,
    );
  });

  it("changes and removes only exams they added", async () => {
    await setStudentMayEdit(deps, parent, "student-1", true);
    const fromParent = await addExam(deps, parent, "student-1", input());
    const own = await addExam(deps, student, "student-1", input());
    if (!fromParent.ok || !own.ok) throw new Error("not added");

    expect(
      await changeExam(deps, student, "student-1", fromParent.exam.id, input()),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(
      await removeExam(deps, student, "student-1", fromParent.exam.id),
    ).toEqual({ ok: false, error: "forbidden" });

    expect(
      (await changeExam(deps, student, "student-1", own.exam.id, input())).ok,
    ).toBe(true);
    expect(await removeExam(deps, student, "student-1", own.exam.id)).toEqual({
      ok: true,
    });
  });

  it("can no longer change their exams once the parent turns editing off", async () => {
    await setStudentMayEdit(deps, parent, "student-1", true);
    const own = await addExam(deps, student, "student-1", input());
    if (!own.ok) throw new Error("not added");
    await setStudentMayEdit(deps, parent, "student-1", false);

    expect(await removeExam(deps, student, "student-1", own.exam.id)).toEqual({
      ok: false,
      error: "forbidden",
    });
    // The parent still can.
    expect(await removeExam(deps, parent, "student-1", own.exam.id)).toEqual({
      ok: true,
    });
  });

  it("can never act for another student", async () => {
    await setStudentMayEdit(deps, parent, "student-1", true);
    expect(await addExam(deps, otherStudent, "student-1", input())).toEqual({
      ok: false,
      error: "forbidden",
    });
  });
});
