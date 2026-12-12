import { describe, expect, it } from "vitest";

import { daysLeftText, examOverview } from "./exam-overview";
import type { ExamSchedule } from "./exams";

const at = new Date("2026-12-12T10:00:00Z");
const exam = (overrides: Partial<ExamSchedule>): ExamSchedule => ({
  id: "exam-1",
  studentId: "student-1",
  subjectId: "mathematics",
  topicIds: ["algebra", "ratio"],
  date: "2026-12-22",
  name: null,
  createdBy: { role: "parent", uid: "parent-1" },
  createdAt: at,
  updatedAt: at,
  ...overrides,
});

const subjects = [
  {
    id: "mathematics",
    name: "Mathematics",
    topics: [
      { id: "algebra", name: "Algebra" },
      { id: "ratio", name: "Ratio" },
    ],
  },
];

const readiness = [
  { subjectId: "mathematics", topicId: "algebra", level: "ready" },
  { subjectId: "mathematics", topicId: "ratio", level: "building" },
] as unknown as Parameters<typeof examOverview>[1];

describe("examOverview", () => {
  it("gives days left, each topic's readiness and the least ready level", () => {
    const { upcoming, past } = examOverview(
      [exam({})],
      readiness,
      subjects,
      "2026-12-12",
    );
    expect(past).toEqual([]);
    expect(upcoming[0]).toMatchObject({
      subjectName: "Mathematics",
      daysLeft: 10,
      level: "building",
      addedBy: "parent",
      addedByStudent: false,
      topics: [
        { topicId: "algebra", topicName: "Algebra", level: "ready" },
        { topicId: "ratio", topicName: "Ratio", level: "building" },
      ],
    });
  });

  it("keeps exams listed for 7 days after, then moves them to past, newest first", () => {
    const { upcoming, past } = examOverview(
      [
        exam({ id: "old", date: "2026-11-01" }),
        exam({ id: "older-past", date: "2026-10-01" }),
        exam({ id: "recent", date: "2026-12-05" }),
      ].sort((a, b) => a.date.localeCompare(b.date)),
      readiness,
      subjects,
      "2026-12-12",
    );
    expect(upcoming.map((e) => e.id)).toEqual(["recent"]);
    expect(past.map((e) => e.id)).toEqual(["old", "older-past"]);
  });

  it("marks a student's own exams and drops topics no longer offered", () => {
    const [view] = examOverview(
      [
        exam({
          topicIds: ["algebra", "gone"],
          createdBy: { role: "student", uid: "student-1" },
        }),
      ],
      readiness,
      subjects,
      "2026-12-12",
    ).upcoming;
    expect(view?.addedByStudent).toBe(true);
    expect(view?.topics.map((t) => t.topicId)).toEqual(["algebra"]);
  });
});

describe("daysLeftText", () => {
  it("says when, in words", () => {
    expect(daysLeftText(0)).toBe("today");
    expect(daysLeftText(1)).toBe("tomorrow");
    expect(daysLeftText(12)).toBe("in 12 days");
    expect(daysLeftText(-1)).toBe("yesterday");
    expect(daysLeftText(-3)).toBe("3 days ago");
  });
});
