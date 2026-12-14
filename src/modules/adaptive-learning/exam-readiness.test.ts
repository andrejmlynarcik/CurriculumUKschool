import { describe, expect, it } from "vitest";

import {
  concernText,
  readinessRules,
  topicReadiness,
  type ObjectiveForReadiness,
} from "./exam-readiness";
import type { MasteryLevel } from "./mastery";

const objective = (
  id: string,
  level: MasteryLevel,
  overrides: Partial<ObjectiveForReadiness> = {},
): ObjectiveForReadiness => ({
  objectiveId: id,
  statement: `Objective ${id}`,
  subjectId: "mathematics",
  subjectName: "Mathematics",
  topicId: "algebra",
  topicName: "Algebra",
  level,
  formal: false,
  lastPractisedAt: level === "not_started" ? null : new Date(),
  ...overrides,
});

const none = new Set<string>();

describe("topicReadiness", () => {
  it("is not started when nothing in the topic was practised", () => {
    const [topic] = topicReadiness(
      [objective("A", "not_started"), objective("B", "not_started")],
      none,
      none,
    );
    expect(topic).toMatchObject({
      level: "not_started",
      objectives: 2,
      secure: 0,
      reason: "No objective in Algebra has been practised yet.",
    });
    expect(topic!.toWorkOn.map((item) => item.concern)).toEqual([
      "not_started",
      "not_started",
    ]);
  });

  it("is building while an objective is below Confident or not started", () => {
    const [topic] = topicReadiness(
      [
        objective("A", "proficient"),
        objective("B", "developing"),
        objective("C", "not_started"),
      ],
      none,
      none,
    );
    expect(topic).toMatchObject({
      level: "building",
      secure: 1,
      reason:
        "1 of 3 objectives secure. Some objectives are not at Confident yet.",
    });
    expect(
      topic!.toWorkOn.map((item) => [item.objective.objectiveId, item.concern]),
    ).toEqual([
      ["B", "below_secure"],
      ["C", "not_started"],
    ]);
  });

  it("is nearly ready when all are Confident but a gap or revision remains", () => {
    const [topic] = topicReadiness(
      [
        objective("A", "confident"),
        objective("B", "mastered"),
        objective("C", "proficient"),
      ],
      new Set(["B"]),
      new Set(["C"]),
    );
    expect(topic).toMatchObject({ level: "nearly_ready", secure: 1 });
    expect(topic!.toWorkOn.map((item) => item.concern)).toEqual([
      "knowledge_gap",
      "revision_due",
    ]);
  });

  it("is ready when every objective is secure", () => {
    const [topic] = topicReadiness(
      [objective("A", "confident"), objective("B", "mastered")],
      none,
      none,
    );
    expect(topic).toMatchObject({
      level: "ready",
      secure: 2,
      toWorkOn: [],
      reason:
        "All 2 objectives at Confident or above, with no gaps and no revision due.",
    });
  });

  it("is formal only when every level rests on reviewed questions", () => {
    const [estimate] = topicReadiness(
      [
        objective("A", "confident", { formal: true }),
        objective("B", "confident"),
      ],
      none,
      none,
    );
    const [formal] = topicReadiness(
      [objective("A", "confident", { formal: true })],
      none,
      none,
    );
    expect(estimate!.formal).toBe(false);
    expect(formal!.formal).toBe(true);
  });

  it("is not made an estimate by objectives not started yet", () => {
    const [topic] = topicReadiness(
      [
        objective("A", "beginner", { formal: true }),
        objective("B", "not_started"),
      ],
      none,
      none,
    );
    expect(topic!.level).toBe("building");
    expect(topic!.formal).toBe(true);
  });

  it("keeps topics apart, in teaching order, and lists at most three to work on, practised first", () => {
    const ratio = { topicId: "ratio", topicName: "Ratio" };
    const topics = topicReadiness(
      [
        objective("A1", "not_started"),
        objective("A2", "not_started"),
        objective("A3", "not_started"),
        objective("A4", "beginner"),
        objective("R1", "confident", ratio),
      ],
      none,
      none,
    );
    expect(topics.map((topic) => topic.topicId)).toEqual(["algebra", "ratio"]);
    // Practised objectives come first, then ones not started.
    expect(
      topics[0]!.toWorkOn.map((item) => item.objective.objectiveId),
    ).toEqual(["A4", "A1", "A2"]);
    expect(topics[0]!.toWorkOn).toHaveLength(readinessRules.maxToWorkOn);
    expect(topics[1]!.level).toBe("ready");
  });
});

describe("concernText", () => {
  it("explains each concern", () => {
    expect(concernText("not_started", "not_started")).toBe("not practised yet");
    expect(concernText("below_secure", "beginner")).toBe(
      "at Beginner; needs Confident",
    );
    expect(concernText("knowledge_gap", "confident")).toBe(
      "recent answers show a gap",
    );
    expect(concernText("revision_due", "mastered")).toBe("due for revision");
  });
});
