import { describe, expect, it } from "vitest";

import type { ExamView } from "./exam-overview";
import {
  mockExamScores,
  revisionInsights,
  suggestionText,
  type MockExamScore,
} from "./revision-insights";

const view = (overrides: Partial<ExamView>): ExamView => ({
  id: "exam-1",
  name: null,
  subjectId: "mathematics",
  subjectName: "Mathematics",
  date: "2026-12-22",
  daysLeft: 10,
  topics: [
    { topicId: "algebra", topicName: "Algebra", level: "ready" },
    { topicId: "ratio", topicName: "Ratio", level: "building" },
    { topicId: "sequences", topicName: "Sequences", level: "nearly_ready" },
  ],
  level: "building",
  addedBy: "parent",
  addedByStudent: false,
  ...overrides,
});

const objective = (statement: string) => ({
  objective: { statement },
  concern: "below_confident",
});

const readiness = [
  {
    subjectId: "mathematics",
    topicId: "ratio",
    toWorkOn: ["R1", "R2", "R3", "R4"].map(objective),
  },
  {
    subjectId: "mathematics",
    topicId: "sequences",
    toWorkOn: [objective("S1")],
  },
] as unknown as Parameters<typeof revisionInsights>[1];

const mock = (overrides: Partial<MockExamScore>): MockExamScore => ({
  examId: "exam-1",
  finishedAt: new Date("2026-12-10T10:00:00Z"),
  correct: 12,
  questions: 20,
  ...overrides,
});

describe("revisionInsights", () => {
  it("lists topics not ready, least ready first, with up to 3 objectives each", () => {
    const [insight] = revisionInsights([view({})], readiness, []);
    expect(insight).toMatchObject({
      title: "Mathematics exam",
      daysLeft: 10,
      soon: false,
      topics: 3,
      readyTopics: 1,
      latestMock: null,
      suggestion: { kind: "revise_topic", topicName: "Ratio" },
    });
    expect(insight?.notReady).toEqual([
      {
        topicId: "ratio",
        topicName: "Ratio",
        level: "building",
        workOn: ["R1", "R2", "R3"],
      },
      {
        topicId: "sequences",
        topicName: "Sequences",
        level: "nearly_ready",
        workOn: ["S1"],
      },
    ]);
  });

  it("suggests starting a topic not practised yet before any other", () => {
    const [insight] = revisionInsights(
      [
        view({
          topics: [
            { topicId: "ratio", topicName: "Ratio", level: "building" },
            { topicId: "algebra", topicName: "Algebra", level: "not_started" },
          ],
        }),
      ],
      readiness,
      [],
    );
    expect(insight?.suggestion).toEqual({
      kind: "start_topic",
      topicName: "Algebra",
    });
  });

  it("marks an exam soon only when it is within 7 days and not ready", () => {
    const soon = revisionInsights([view({ daysLeft: 7 })], readiness, []);
    expect(soon[0]?.soon).toBe(true);
    const later = revisionInsights([view({ daysLeft: 8 })], readiness, []);
    expect(later[0]?.soon).toBe(false);
    const ready = revisionInsights(
      [
        view({
          daysLeft: 2,
          topics: [
            { topicId: "algebra", topicName: "Algebra", level: "ready" },
          ],
          level: "ready",
        }),
      ],
      readiness,
      [],
    );
    expect(ready[0]?.soon).toBe(false);
  });

  it("suggests a mock exam once every topic is ready, then keeping going", () => {
    const allReady = view({
      name: "End of term",
      topics: [{ topicId: "algebra", topicName: "Algebra", level: "ready" }],
      level: "ready",
    });
    expect(revisionInsights([allReady], readiness, [])[0]?.suggestion).toEqual({
      kind: "take_mock_exam",
    });
    const [taken] = revisionInsights([allReady], readiness, [
      mock({ correct: 9 }),
      mock({ correct: 15, finishedAt: new Date("2026-12-11T10:00:00Z") }),
      mock({ examId: "exam-2", finishedAt: new Date("2026-12-12T10:00:00Z") }),
    ]);
    expect(taken?.title).toBe("End of term");
    expect(taken?.latestMock?.correct).toBe(15);
    expect(taken?.suggestion).toEqual({ kind: "keep_revising" });
  });

  it("leaves out past exams and those with no topics left", () => {
    expect(
      revisionInsights(
        [view({ daysLeft: -1 }), view({ id: "exam-2", topics: [] })],
        readiness,
        [],
      ),
    ).toEqual([]);
  });
});

describe("suggestionText", () => {
  it("names the student and the topic", () => {
    expect(
      suggestionText({ kind: "start_topic", topicName: "Ratio" }, "Ali"),
    ).toBe("Ali has not practised Ratio yet: start there.");
    expect(suggestionText({ kind: "take_mock_exam" }, "Ali")).toContain(
      "how Ali does under exam conditions",
    );
  });
});

describe("mockExamScores", () => {
  it("keeps finished mock exams only", () => {
    const finishedAt = new Date("2026-12-10T10:00:00Z");
    const base = { correct: 3, questions: 10, finishedAt };
    expect(
      mockExamScores([
        { ...base, kind: "mock_exam", examId: "exam-1" },
        { ...base, kind: "mock_exam", examId: "exam-1", finishedAt: null },
        { ...base, kind: "topic_check", examId: null },
      ]),
    ).toEqual([{ examId: "exam-1", finishedAt, correct: 3, questions: 10 }]);
  });
});
