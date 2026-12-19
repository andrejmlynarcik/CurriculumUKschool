import { describe, expect, it } from "vitest";

import { graphSchema } from "./graph";

const line = {
  kind: "coordinate",
  description: "The line y = 2x - 1, crossing the y-axis at -1.",
  x: { min: -3, max: 3, step: 1, label: "x" },
  y: { min: -7, max: 5, step: 1 },
  lines: [
    {
      points: [
        { x: -3, y: -7 },
        { x: 3, y: 5 },
      ],
      label: "y = 2x - 1",
    },
  ],
};

const bars = {
  kind: "bar",
  description: "Pets in class 8B: 12 dogs, 9 cats, 3 fish.",
  categoryLabel: "Pet",
  y: { min: 0, max: 14, step: 2, label: "Number of pupils" },
  bars: [
    { label: "Dog", value: 12 },
    { label: "Cat", value: 9 },
    { label: "Fish", value: 3 },
  ],
};

const messages = (data: unknown) => {
  const result = graphSchema.safeParse(data);
  return result.success ? [] : result.error.issues.map((i) => i.message);
};

describe("graphSchema", () => {
  it("accepts a coordinate graph and a bar chart", () => {
    expect(messages(line)).toEqual([]);
    expect(messages(bars)).toEqual([]);
    expect(
      graphSchema.parse({
        ...line,
        lines: undefined,
        points: [{ x: 1, y: 1 }],
      }),
    ).toMatchObject({ lines: [], points: [{ x: 1, y: 1 }] });
  });

  it("never stores an array inside an array, which Firestore refuses", () => {
    const parsed = JSON.stringify([
      graphSchema.parse(line),
      graphSchema.parse(bars),
    ]);
    expect(parsed.slice(1, -1)).not.toMatch(/\[\s*\[/);
    expect(
      messages({
        ...line,
        lines: [
          {
            points: [
              [-3, -7],
              [3, 5],
            ],
          },
        ],
      }),
    ).not.toEqual([]);
  });

  it("needs a description, so screen readers get the information", () => {
    expect(messages({ ...line, description: " " })).not.toEqual([]);
    expect(messages({ ...bars, description: undefined })).not.toEqual([]);
  });

  it("refuses anything that is not graph data, such as SVG or links", () => {
    expect(messages({ ...line, svg: "<svg onload=alert(1)>" })).not.toEqual([]);
    expect(
      messages({ ...line, kind: "image", url: "https://example.com" }),
    ).not.toEqual([]);
  });

  it("keeps lines and points inside the axes", () => {
    expect(
      messages({
        ...line,
        lines: [
          {
            points: [
              { x: -3, y: -7 },
              { x: 4, y: 7 },
            ],
          },
        ],
      }),
    ).toContain("must be inside the axes");
    expect(
      messages({ ...line, lines: [], points: [{ x: 0, y: 9 }] }),
    ).toContain("must be inside the axes");
    expect(messages({ ...line, lines: [], points: [] })).toContain(
      "a graph needs at least one line or point",
    );
  });

  it("checks the axes", () => {
    expect(messages({ ...line, x: { min: 2, max: 2, step: 1 } })).toContain(
      "max must be greater than min",
    );
    expect(messages({ ...line, x: { min: 0, max: 100, step: 1 } })).toContain(
      "must have at most 40 steps from min to max",
    );
    expect(messages({ ...line, x: { min: 0, max: 4, step: 0 } })).not.toEqual(
      [],
    );
  });

  it("starts bar charts at 0 and keeps bars below the top", () => {
    expect(messages({ ...bars, y: { ...bars.y, min: 2 } })).toContain(
      "a bar chart's axis must start at 0",
    );
    expect(
      messages({ ...bars, bars: [{ label: "Dog", value: 20 }] }),
    ).toContain("must not be above the axis maximum");
    expect(
      messages({ ...bars, bars: [{ label: "Dog", value: -1 }] }),
    ).not.toEqual([]);
  });
});
