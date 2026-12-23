import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ObjectiveMasteryRow } from "@/modules/learning-analytics/mastery-overview";

import { MasteryList } from "./mastery-list";

const row = (
  objectiveId: string,
  overrides: Partial<ObjectiveMasteryRow>,
): ObjectiveMasteryRow => ({
  subjectId: "mathematics",
  subjectName: "Mathematics",
  topicId: "algebra",
  topicName: "Algebra",
  statement: `Objective ${objectiveId}`,
  lessonId: "L1",
  lessonTitle: "Lesson",
  prerequisiteIds: [],
  lastPractisedAt: null,
  lastOwnAnswerAt: null,
  objectiveId,
  level: "not_started",
  formalLevel: "not_started",
  formal: false,
  independentQuestions: 0,
  questionCount: 2,
  reason: "Not practised yet.",
  ...overrides,
});

describe("MasteryList", () => {
  it("shows each level with its reason, and marks estimates", () => {
    render(
      <MasteryList
        rows={[
          row("A", {
            level: "confident",
            formalLevel: "confident",
            formal: true,
            reason: "Formal reason.",
          }),
          row("B", {
            level: "proficient",
            formalLevel: "developing",
            reason: "Estimate reason.",
          }),
          row("C", {}),
        ]}
      />,
    );

    const [a, b, c] = screen.getAllByRole("listitem");
    expect(a).toHaveTextContent("Confident");
    expect(a).toHaveTextContent("Formal reason.");
    expect(a).not.toHaveTextContent("Practice estimate");
    expect(b).toHaveTextContent("Proficient (practice estimate)");
    expect(b).toHaveTextContent("Formal record: Developing.");
    expect(c).toHaveTextContent("Not started");
    expect(c).not.toHaveTextContent("estimate");
  });

  it("says when there is nothing to assess", () => {
    render(<MasteryList rows={[]} />);
    expect(
      screen.getByText("No learning objectives have practice questions yet."),
    ).toBeInTheDocument();
  });
});

describe("MasteryList groups", () => {
  it("summarises each subject and topic: started, and at Confident or above", () => {
    render(
      <MasteryList
        rows={[
          row("A", { level: "mastered", formal: true }),
          row("B", { level: "beginner" }),
          { ...row("C", {}), topicId: "ratio", topicName: "Ratio" },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 3, name: "Mathematics" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 of 3 objectives started, 1 at Confident or above"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 of 2 objectives started, 1 at Confident or above"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("0 of 1 objective started, 0 at Confident or above"),
    ).toBeInTheDocument();
  });
});
