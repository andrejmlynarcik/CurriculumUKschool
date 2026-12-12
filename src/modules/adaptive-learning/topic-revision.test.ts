import { describe, expect, it } from "vitest";

import { topicReadiness, type ObjectiveForReadiness } from "./exam-readiness";
import type { MasteryLevel } from "./mastery";
import { topicRevisionRules, topicRevisionSet } from "./topic-revision";

const objective = (id: string, level: MasteryLevel): ObjectiveForReadiness => ({
  objectiveId: id,
  statement: `Objective ${id}`,
  subjectId: "mathematics",
  subjectName: "Mathematics",
  topicId: "algebra",
  topicName: "Algebra",
  level,
  formal: false,
  lastPractisedAt: level === "not_started" ? null : new Date(),
});

/** n questions per objective, in teaching order: A1, A2, ... */
const questions = (ids: string[], n: number) =>
  ids.flatMap((id) =>
    Array.from({ length: n }, (_, i) => ({
      id: `${id}${i + 1}`,
      objectiveId: id,
    })),
  );

const none = new Set<string>();

const readinessOf = (...objectives: ObjectiveForReadiness[]) =>
  topicReadiness(objectives, none, none)[0]!;

const ids = (set: { questions: { question: { id: string } }[] }) =>
  set.questions.map((entry) => entry.question.id);

describe("topicRevisionSet", () => {
  it("starts with the objectives to work on, then one from each other", () => {
    const readiness = readinessOf(
      objective("A", "mastered"),
      objective("B", "developing"),
      objective("C", "proficient"),
    );
    const set = topicRevisionSet(
      readiness,
      questions(["A", "B", "C"], 4),
      none,
    );
    expect(set.focus.map((item) => item.objective.objectiveId)).toEqual(["B"]);
    expect(ids(set)).toEqual(["B1", "B2", "B3", "A1", "C1"]);
  });

  it("puts questions answered on the student's own last within an objective", () => {
    const readiness = readinessOf(
      objective("A", "beginner"),
      objective("B", "mastered"),
    );
    const set = topicRevisionSet(
      readiness,
      questions(["A", "B"], 4),
      new Set(["A1", "A2", "B1"]),
    );
    expect(ids(set)).toEqual(["A3", "A4", "A1", "B2"]);
    expect(set.questions.map((entry) => entry.review)).toEqual([
      false,
      false,
      true,
      false,
    ]);
  });

  it("is a short check across every objective when the topic is ready", () => {
    const readiness = readinessOf(
      objective("A", "confident"),
      objective("B", "mastered"),
    );
    const set = topicRevisionSet(readiness, questions(["A", "B"], 3), none);
    expect(set.focus).toEqual([]);
    expect(ids(set)).toEqual(["A1", "B1"]);
  });

  it("starts a topic not practised yet with its first objectives", () => {
    const readiness = readinessOf(
      objective("A", "not_started"),
      objective("B", "not_started"),
      objective("C", "not_started"),
      objective("D", "not_started"),
    );
    const set = topicRevisionSet(
      readiness,
      questions(["A", "B", "C", "D"], 3),
      none,
    );
    expect(ids(set)).toEqual([
      "A1",
      "A2",
      "A3",
      "B1",
      "B2",
      "B3",
      "C1",
      "C2",
      "C3",
      "D1",
    ]);
  });

  it("never has more than the most questions allowed", () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      objective(`O${i}`, "mastered"),
    );
    many[0] = objective("O0", "beginner");
    many[1] = objective("O1", "beginner");
    many[2] = objective("O2", "beginner");
    const set = topicRevisionSet(
      readinessOf(...many),
      questions(
        many.map((o) => o.objectiveId),
        5,
      ),
      none,
    );
    expect(set.questions).toHaveLength(topicRevisionRules.maxQuestions);
    expect(ids(set).slice(-1)).toEqual(["O31"]);
  });

  it("ignores duplicate questions and objectives without questions", () => {
    const readiness = readinessOf(
      objective("A", "developing"),
      objective("B", "developing"),
    );
    const qs = questions(["B"], 2);
    const set = topicRevisionSet(readiness, [...qs, ...qs], none);
    expect(set.focus.map((item) => item.objective.objectiveId)).toEqual(["B"]);
    expect(ids(set)).toEqual(["B1", "B2"]);
  });
});
