import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { HistoryEntry } from "@/modules/learning-analytics/assessment-history";

import { AssessmentHistoryList } from "./assessment-history-list";

const entry = (overrides: Partial<HistoryEntry>): HistoryEntry => ({
  at: new Date("2026-12-08T10:05:00Z"),
  questionId: "ALG-001-Q001",
  prompt: "Solve x + 4 = 9.",
  topicName: "Algebra",
  objectiveStatement: "An outcome.",
  result: "correct",
  support: "independent",
  ...overrides,
});

describe("AssessmentHistoryList", () => {
  it("shows each day's totals and each answer in words", () => {
    render(
      <AssessmentHistoryList
        history={{
          totalAnswers: 5,
          shownAnswers: 3,
          days: [
            {
              day: "2026-12-08",
              answered: 3,
              correct: 2,
              correctOnOwn: 1,
              entries: [
                entry({}),
                entry({ support: "with_hints" }),
                entry({ result: "incorrect", prompt: null, topicName: null }),
              ],
            },
          ],
        }}
      />,
    );

    const day = screen.getByRole("region", { name: "Tuesday 8 December" });
    expect(day).toHaveTextContent(
      "3 answers: 2 correct, 1 of them on their own.",
    );
    const items = within(day).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("10:05 · Algebra");
    expect(items[0]).toHaveTextContent("Solve x + 4 = 9.");
    expect(items[0]).toHaveTextContent("Correct, on their own");
    expect(items[1]).toHaveTextContent("Correct, with hints");
    expect(items[2]).toHaveTextContent("A question that is no longer used");
    expect(items[2]).toHaveTextContent("Not correct");
    expect(
      screen.getByText("Showing the latest 3 of 5 answers."),
    ).toBeInTheDocument();
  });

  it("says when there are no answers yet", () => {
    render(
      <AssessmentHistoryList
        history={{ days: [], totalAnswers: 0, shownAnswers: 0 }}
      />,
    );
    expect(
      screen.getByText("No answers yet. They appear here after practice."),
    ).toBeInTheDocument();
  });
});
