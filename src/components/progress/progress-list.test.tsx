import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { LessonProgressRow } from "@/modules/learning-analytics/progress-overview";

import { ProgressList } from "./progress-list";

const row = (
  lessonId: string,
  progress: LessonProgressRow["progress"],
): LessonProgressRow => ({
  subjectId: "mathematics",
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
