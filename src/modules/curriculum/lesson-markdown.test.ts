import { describe, expect, it } from "vitest";

import { parseLessonMarkdown } from "./lesson-markdown";

describe("parseLessonMarkdown", () => {
  it("drops the title line and parses headings, paragraphs and inline marks", () => {
    const { blocks, issues } = parseLessonMarkdown(
      [
        "# Two-step equations",
        "",
        "Solve `3x + 5 = 20` in **two** steps.",
        "It still counts as one paragraph.",
        "",
        "## Watch out",
        "### Detail",
      ].join("\n"),
    );

    expect(issues).toEqual([]);
    expect(blocks).toEqual([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Solve " },
          { type: "code", text: "3x + 5 = 20" },
          { type: "text", text: " in " },
          { type: "strong", text: "two" },
          {
            type: "text",
            text: " steps. It still counts as one paragraph.",
          },
        ],
      },
      {
        type: "heading",
        level: 2,
        content: [{ type: "text", text: "Watch out" }],
      },
      {
        type: "heading",
        level: 3,
        content: [{ type: "text", text: "Detail" }],
      },
    ]);
  });

  it("parses bulleted and numbered lists, with indented continuation lines", () => {
    const { blocks, issues } = parseLessonMarkdown(
      [
        "1. Subtract 5",
        "   from both sides",
        "2. Divide by 3",
        "",
        "- one",
        "- two",
      ].join("\n"),
    );

    expect(issues).toEqual([]);
    expect(blocks).toEqual([
      {
        type: "list",
        ordered: true,
        items: [
          [{ type: "text", text: "Subtract 5 from both sides" }],
          [{ type: "text", text: "Divide by 3" }],
        ],
      },
      {
        type: "list",
        ordered: false,
        items: [
          [{ type: "text", text: "one" }],
          [{ type: "text", text: "two" }],
        ],
      },
    ]);
  });

  it("parses tables", () => {
    const { blocks, issues } = parseLessonMarkdown(
      [
        "| Operation | Inverse |",
        "| --------- | ------- |",
        "| + (add)   | `-`     |",
      ].join("\n"),
    );

    expect(issues).toEqual([]);
    expect(blocks).toEqual([
      {
        type: "table",
        header: [
          [{ type: "text", text: "Operation" }],
          [{ type: "text", text: "Inverse" }],
        ],
        rows: [
          [[{ type: "text", text: "+ (add)" }], [{ type: "code", text: "-" }]],
        ],
      },
    ]);
  });

  it("reports unsupported syntax and keeps it as plain text", () => {
    const { blocks, issues } = parseLessonMarkdown(
      [
        "See [this](https://example.com) <script>alert(1)</script>",
        "",
        "#### Too deep",
        "",
        "> quote",
        "",
        "an *italic* word",
        "",
        "| a | b |",
        "| a | b | c |",
      ].join("\n"),
    );

    expect(issues).toEqual([
      "line 1: links and images are not supported",
      "line 1: HTML is not supported",
      "line 3: only ## and ### headings are allowed",
      "line 5: quotes are not supported",
      "line 7: italics and stray * are not supported (use × for times)",
      "line 9: a table needs a |---| line after its header",
      "line 10: table row has 3 cells, expected 2",
    ]);
    expect(blocks[0]).toEqual({
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "See [this](https://example.com) <script>alert(1)</script>",
        },
      ],
    });
  });
});

describe("parseLessonMarkdown graphs", () => {
  const graph = [
    "```graph",
    "{",
    '  "kind": "coordinate",',
    '  "description": "The point (2, 3).",',
    '  "x": { "min": -4, "max": 4, "step": 1 },',
    '  "y": { "min": -4, "max": 4, "step": 1 },',
    '  "points": [{ "at": [2, 3], "label": "A" }]',
    "}",
    "```",
  ];

  it("parses a graph block, even straight after a paragraph", () => {
    const { blocks, issues } = parseLessonMarkdown(
      ["Plot the point:", ...graph, "Then read it back."].join("\n"),
    );

    expect(issues).toEqual([]);
    expect(blocks.map((block) => block.type)).toEqual([
      "paragraph",
      "graph",
      "paragraph",
    ]);
    expect(blocks[1]).toMatchObject({
      type: "graph",
      graph: { kind: "coordinate", points: [{ at: [2, 3], label: "A" }] },
    });
  });

  it("reports a graph that is not valid JSON or not a valid graph", () => {
    expect(
      parseLessonMarkdown(["```graph", "{ nope", "```"].join("\n")).issues,
    ).toEqual(["line 1: graph is not valid JSON"]);

    const invalid = parseLessonMarkdown(
      graph.map((line) => line.replace("[2, 3]", "[9, 3]")).join("\n"),
    );
    expect(invalid.blocks).toEqual([]);
    expect(invalid.issues).toEqual([
      "line 1: graph points.0.at: must be inside the axes",
    ]);
  });

  it("reports a graph block with no closing fence", () => {
    expect(parseLessonMarkdown(graph.slice(0, -1).join("\n")).issues).toEqual([
      "line 1: graph block has no closing ```",
    ]);
  });

  it("still refuses other code blocks", () => {
    const { issues } = parseLessonMarkdown(
      ["Some text", "```js", "alert(1)", "```"].join("\n"),
    );
    expect(issues).toContain("line 2: code blocks are not supported");
  });
});
