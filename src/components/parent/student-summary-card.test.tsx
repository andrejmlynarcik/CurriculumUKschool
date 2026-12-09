import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StudentSummaryText } from "./student-summary-card";

describe("StudentSummaryText", () => {
  it("summarises subjects, gaps, revision and the next step", () => {
    const { container } = render(
      <StudentSummaryText
        summary={{
          subjects: [
            {
              subjectId: "mathematics",
              subjectName: "Mathematics",
              objectives: 6,
              started: 1,
              confidentOrAbove: 0,
            },
          ],
          gaps: 1,
          revisionDue: 0,
          lastPractisedAt: new Date("2026-12-08T10:00:00Z"),
          nextStep: "Practise Solving two-step equations again",
        }}
      />,
    );
    expect(container).toHaveTextContent(
      "Mathematics: 1 of 6 objectives started, 0 at Confident or above.",
    );
    expect(container).toHaveTextContent(
      "1 knowledge gap · 0 due for revision · Last practised Tuesday 8 December.",
    );
    expect(container).toHaveTextContent(
      "Next: Practise Solving two-step equations again.",
    );
  });

  it("says when a student has not practised yet", () => {
    render(
      <StudentSummaryText
        summary={{
          subjects: [],
          gaps: 0,
          revisionDue: 0,
          lastPractisedAt: null,
          nextStep: "Start Letters, variables and expressions",
        }}
      />,
    );
    expect(
      screen.getByText(
        "Not practised yet. Suggested first step: Start Letters, variables and expressions.",
      ),
    ).toBeInTheDocument();
  });
});
