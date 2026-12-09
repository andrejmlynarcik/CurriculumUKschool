import { describe, expect, it } from "vitest";

import type { MasteryLevel } from "@/modules/adaptive-learning/mastery";

import { summariseStudent } from "./student-summary";

const row = (
  subjectId: string,
  level: MasteryLevel,
  lastPractisedAt: string | null,
) => ({
  subjectId,
  subjectName: subjectId === "maths" ? "Mathematics" : "English",
  level,
  lastPractisedAt: lastPractisedAt ? new Date(lastPractisedAt) : null,
});

describe("summariseStudent", () => {
  it("counts progress per subject and picks the first next step", () => {
    const summary = summariseStudent({
      mastery: [
        row("maths", "confident", "2026-12-07T10:00:00Z"),
        row("maths", "beginner", "2026-12-08T10:00:00Z"),
        row("maths", "not_started", null),
        row("english", "mastered", "2026-12-01T10:00:00Z"),
      ],
      gaps: [{}],
      revision: [{ revision: { due: true } }, { revision: { due: false } }],
      recommendations: [{ action: "Practise A again" }, { action: "Start B" }],
    });

    expect(summary).toEqual({
      subjects: [
        {
          subjectId: "maths",
          subjectName: "Mathematics",
          objectives: 3,
          started: 2,
          confidentOrAbove: 1,
        },
        {
          subjectId: "english",
          subjectName: "English",
          objectives: 1,
          started: 1,
          confidentOrAbove: 1,
        },
      ],
      gaps: 1,
      revisionDue: 1,
      lastPractisedAt: new Date("2026-12-08T10:00:00Z"),
      nextStep: "Practise A again",
    });
  });

  it("is empty for a student who has not practised", () => {
    expect(
      summariseStudent({
        mastery: [row("maths", "not_started", null)],
        gaps: [],
        revision: [],
        recommendations: [],
      }),
    ).toMatchObject({ lastPractisedAt: null, nextStep: null, gaps: 0 });
  });
});
