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
