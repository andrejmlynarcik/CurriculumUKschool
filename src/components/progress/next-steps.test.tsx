import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { KnowledgeGapList, NextStepList } from "./next-steps";

const row = {
  objectiveId: "ALG-004",
  statement: "Solve two-step linear equations.",
  lessonTitle: "Solving two-step equations",
  topicName: "Algebra",
  prerequisiteIds: [],
  level: "beginner" as const,
  independentQuestions: 0,
  lastPractisedAt: new Date("2026-12-08T10:00:00Z"),
};

describe("KnowledgeGapList", () => {
  it("names each gap, its kind and why", () => {
    render(
      <KnowledgeGapList
        gaps={[{ objective: row, kind: "not_on_own_yet", reason: "Because." }]}
      />,
    );
    const item = screen.getByRole("listitem");
    expect(item).toHaveTextContent(
      "Algebra · Solving two-step equations · Beginner",
    );
    expect(item).toHaveTextContent("Solve two-step linear equations.");
    expect(item).toHaveTextContent("Not yet answered without help. Because.");
  });

  it("says when there are no gaps", () => {
    render(<KnowledgeGapList gaps={[]} />);
    expect(screen.getByText(/No gaps found/)).toBeInTheDocument();
  });
});

describe("NextStepList", () => {
  it("lists the steps in order, each with why", () => {
    render(
      <NextStepList
        steps={[
          {
            objective: row,
            kind: "practise_again",
            action: "Practise Solving two-step equations again",
            reason: "Because.",
          },
          {
            objective: { ...row, objectiveId: "ALG-005" },
            kind: "start",
            action: "Start Equations with negatives",
            reason: "Ready.",
          },
        ]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent(
      "Practise Solving two-step equations again.Why: Because.",
    );
    expect(items[1]).toHaveTextContent("Start Equations with negatives.");
  });

  it("says when there is nothing to suggest", () => {
    render(<NextStepList steps={[]} />);
    expect(screen.getByText(/Nothing to suggest/)).toBeInTheDocument();
  });
});
