import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { graphSchema } from "@/modules/curriculum/graph";

import { GraphFigure } from "./graph-figure";

describe("GraphFigure", () => {
  it("draws a coordinate graph with its description for screen readers", () => {
    const { container } = render(
      <GraphFigure
        graph={graphSchema.parse({
          kind: "coordinate",
          description: "Points A(1, 2) and B(-3, 4).",
          x: { min: -5, max: 5, step: 1 },
          y: { min: -5, max: 5, step: 1 },
          lines: [
            {
              points: [
                { x: -5, y: -5 },
                { x: 5, y: 5 },
              ],
            },
          ],
          points: [
            { x: 1, y: 2, label: "A" },
            { x: -3, y: 4, label: "<b>B</b>" },
          ],
        })}
      />,
    );

    expect(
      screen.getByRole("img", { name: "Points A(1, 2) and B(-3, 4)." }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("circle")).toHaveLength(2);
    expect(container.querySelectorAll("polyline")).toHaveLength(1);
    // Content is text, never markup.
    expect(container.querySelector("b")).toBeNull();
    expect(container.textContent).toContain("<b>B</b>");
  });

  it("draws one bar per category", () => {
    const { container } = render(
      <GraphFigure
        graph={graphSchema.parse({
          kind: "bar",
          description: "12 dogs and 9 cats.",
          y: { min: 0, max: 12, step: 2 },
          bars: [
            { label: "Dog", value: 12 },
            { label: "Cat", value: 9 },
          ],
        })}
      />,
    );

    expect(
      screen.getByRole("img", { name: "12 dogs and 9 cats." }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("rect")).toHaveLength(2);
    expect(container.textContent).toContain("Dog");
  });
});
