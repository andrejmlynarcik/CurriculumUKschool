import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RevisionList, type RevisionRow } from "./revision-list";

const row = (
  objectiveId: string,
  due: boolean,
  dueAt = new Date("2026-12-14T10:00:00Z"),
): RevisionRow => ({
  subjectId: "mathematics",
  subjectName: "Mathematics",
  topicId: "algebra",
  topicName: "Algebra",
  statement: `Objective ${objectiveId}`,
  lessonId: `${objectiveId}-L01`,
  lessonTitle: "Lesson",
  prerequisiteIds: [],
  objectiveId,
  level: "confident",
  formalLevel: "not_started",
  formal: false,
  independentQuestions: 2,
  questionCount: 2,
  reason: "Reason.",
  lastPractisedAt: null,
  lastOwnAnswerAt: null,
  revision: { objectiveId, dueAt, due, reason: "Revision reason." },
});

describe("RevisionList", () => {
  it("separates what is due now from what comes up next", () => {
    render(
      <RevisionList linkLessons rows={[row("A", true), row("B", false)]} />,
    );

    const now = screen.getByRole("region", { name: "Due now" });
    expect(now).toHaveTextContent("Objective A");
    expect(now).toHaveTextContent("Due now. Revision reason.");
    expect(
      within(now).getByRole("link", { name: "Objective A" }),
    ).toHaveAttribute(
      "href",
      "/student/learn/mathematics/algebra/A-L01/practice",
    );
    expect(screen.getByRole("region", { name: "Coming up" })).toHaveTextContent(
      "Due Monday 14 December. Revision reason.",
    );
  });

  it("has no links for a parent, and says when nothing is due", () => {
    render(<RevisionList linkLessons={false} rows={[row("B", false)]} />);
    expect(screen.getByText("Nothing is due now.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("explains that revision follows practice", () => {
    render(<RevisionList linkLessons rows={[]} />);
    expect(
      screen.getByText(
        "Nothing to revise yet: revision starts after practice.",
      ),
    ).toBeInTheDocument();
  });
});
