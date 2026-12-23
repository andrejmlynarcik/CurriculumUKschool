import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { LessonProgressRow } from "@/modules/learning-analytics/progress-overview";

import { ProgressList } from "./progress-list";

const row = (
  lessonId: string,
  progress: LessonProgressRow["progress"],
): LessonProgressRow => ({
  subjectId: "mathematics",
  subjectName: "Mathematics",
  topicId: "algebra",
  topicName: "Algebra",
  lessonId,
  lessonTitle: `Lesson ${lessonId}`,
  progress,
});

describe("ProgressList", () => {
  it("shows correct and unaided answers per lesson", () => {
    render(
      <ProgressList
        linkLessons
        emptyText="Nothing yet."
        rows={[
          row("L1", {
            questionCount: 4,
            correct: 3,
            independent: 1,
            lastPractisedAt: new Date("2026-12-05T10:00:00Z"),
          }),
          row("L2", {
            questionCount: 2,
            correct: 0,
            independent: 0,
            lastPractisedAt: null,
          }),
        ]}
      />,
    );

    expect(
      screen.getByText("3 of 4 questions correct, 1 without help"),
    ).toBeInTheDocument();
    expect(screen.getByText("Last practised 5 December")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lesson L1" })).toHaveAttribute(
      "href",
      "/student/learn/mathematics/algebra/L1",
    );
    expect(screen.getByText("Not practised yet")).toBeInTheDocument();
  });

  it("says so when nothing has been practised", () => {
    render(
      <ProgressList
        linkLessons={false}
        emptyText="Nothing yet."
        rows={[
          row("L1", {
            questionCount: 4,
            correct: 0,
            independent: 0,
            lastPractisedAt: null,
          }),
        ]}
      />,
    );
    expect(screen.getByText("Nothing yet.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("ProgressList groups", () => {
  it("groups lessons by subject and topic, closed, with a summary for each", () => {
    const practised = {
      questionCount: 4,
      correct: 3,
      independent: 1,
      lastPractisedAt: new Date("2026-12-05T10:00:00Z"),
    };
    const fresh = {
      questionCount: 2,
      correct: 0,
      independent: 0,
      lastPractisedAt: null,
    };
    const { container } = render(
      <ProgressList
        linkLessons
        emptyText="Nothing yet."
        rows={[
          row("L1", practised),
          row("L2", fresh),
          {
            ...row("R1", fresh),
            topicId: "ratio",
            topicName: "Ratio",
          },
          {
            ...row("C1", fresh),
            subjectId: "chemistry",
            subjectName: "Chemistry",
            topicId: "atoms",
            topicName: "Atoms",
          },
        ]}
      />,
    );

    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Mathematics", "Chemistry"]);
    expect(
      screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent),
    ).toEqual(["Algebra", "Ratio", "Atoms"]);
    expect(screen.getByText("1 of 3 lessons practised")).toBeInTheDocument();
    expect(
      screen.getByText("1 of 2 lessons practised · 3 of 6 questions correct"),
    ).toBeInTheDocument();
    expect(screen.getByText("0 of 1 lesson practised")).toBeInTheDocument();
    for (const group of container.querySelectorAll("details")) {
      expect(group).not.toHaveAttribute("open");
    }
  });
});
