import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { parseLessonMarkdown } from "@/modules/curriculum/lesson-markdown";

import { LessonBody } from "./lesson-body";

const renderLesson = (source: string) =>
  render(<LessonBody blocks={parseLessonMarkdown(source).blocks} />);

describe("LessonBody", () => {
  it("renders headings, lists, tables and inline marks accessibly", () => {
    renderLesson(
      [
        "## Inverse operations",
        "Use **inverse** operations on `3x + 5 = 20`.",
        "1. Subtract 5",
        "2. Divide by 3",
        "",
        "| Operation | Inverse |",
        "| --- | --- |",
        "| add | subtract |",
      ].join("\n"),
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "Inverse operations" }),
    ).toBeInTheDocument();
    expect(screen.getByText("inverse").tagName).toBe("STRONG");
    expect(screen.getByText("3x + 5 = 20").tagName).toBe("CODE");
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem"),
    ).toHaveLength(2);
    expect(
      screen.getByRole("columnheader", { name: "Operation" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "subtract" })).toBeInTheDocument();
  });

  it("shows HTML in lesson files as text, never as markup", () => {
    const { container } = renderLesson('Hi <img src=x onerror="alert(1)">');

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText(/<img src=x/)).toBeInTheDocument();
  });
});
