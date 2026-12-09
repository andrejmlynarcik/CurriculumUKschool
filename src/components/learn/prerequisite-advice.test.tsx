import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ObjectiveMasteryRow } from "@/modules/learning-analytics/mastery-overview";

import { PrerequisiteAdvice } from "./prerequisite-advice";

const row: ObjectiveMasteryRow = {
  subjectId: "mathematics",
  subjectName: "Mathematics",
  topicId: "algebra",
  topicName: "Algebra",
  statement: "Solve one-step linear equations.",
  lessonId: "ALG-003-L01",
  lessonTitle: "One-step equations",
  prerequisiteIds: [],
  objectiveId: "ALG-003",
  level: "developing",
  formalLevel: "not_started",
  formal: false,
  independentQuestions: 1,
  questionCount: 3,
  reason: "Reason.",
  lastPractisedAt: null,
  lastOwnAnswerAt: null,
};

describe("PrerequisiteAdvice", () => {
  it("suggests what to practise first, without blocking", () => {
    render(<PrerequisiteAdvice rows={[row]} />);

    const advice = screen.getByRole("region", {
      name: "This lesson builds on",
    });
    expect(advice).toHaveTextContent("(you are at Developing)");
    expect(advice).toHaveTextContent("Or carry on: it is up to you.");
    expect(
      screen.getByRole("link", { name: "Solve one-step linear equations." }),
    ).toHaveAttribute("href", "/student/learn/mathematics/algebra/ALG-003-L01");
  });

  it("shows nothing when the student is ready", () => {
    const { container } = render(<PrerequisiteAdvice rows={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
