import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryAssessments } from "@/modules/exam-preparation/in-memory-assessments";

import { tutorTestCatalog } from "../../../tests/fixtures/ai-tutor-catalog";
import { explainLesson, type ExplainDeps } from "./explain-service";
import { lessonPlainText, parseExplain } from "./explain-another-way";
import type { ChatMessage } from "./gateway";
import { createInMemoryAiTutorSettings } from "./in-memory-settings";
import { createInMemoryAiUsage } from "./in-memory-usage";
import { aiUsageRules } from "./usage";

const now = new Date("2026-12-15T10:00:00Z");
const goodReply = JSON.stringify({
  explanation:
    "Think of wrapping a present: you undo the last thing first. Take the paper off, then open the box.",
  example: "3x + 1 = 10. Subtract 1: 3x = 9. Divide by 3: x = 3.",
});

describe("explainLesson (ADR-019 step 3)", () => {
  let deps: ExplainDeps;
  let sent: ChatMessage[][];
  let reply: string;

  beforeEach(async () => {
    sent = [];
    reply = goodReply;
    const settings = createInMemoryAiTutorSettings();
    await settings.setTutorOn("student-1", true, now);
    await settings.setStudentAgreed("student-1", now, now);
    deps = {
      catalog: tutorTestCatalog(),
      assessments: createInMemoryAssessments(),
      usage: createInMemoryAiUsage(),
      settings,
      available: () => true,
      ask: async (messages, parse) => {
        sent.push([...messages]);
        const value = parse(reply);
        return value
          ? { ok: true, value, provider: "fake", model: "m", tried: [] }
          : { ok: false, tried: ["fake/m:unreadable"] };
      },
      now,
    };
  });

  it("explains the lesson another way and counts one request", async () => {
    expect(await explainLesson(deps, "student-1", "ALG-004-L01")).toEqual({
      ok: true,
      ai: JSON.parse(goodReply),
      remaining: aiUsageRules.dailyLimit - 1,
    });
  });

  it("sends only the verified lesson, never who the student is", async () => {
    await explainLesson(deps, "student-1", "ALG-004-L01");
    const text = (sent[0] ?? []).map((m) => m.content).join("\n");
    expect(text).toContain("mathematics tutor");
    expect(text).toContain("Lesson: Two-step equations");
    expect(text).toContain("Objectives: Solve two-step linear equations.");
    expect(text).toContain(
      "To solve 2x + 3 = 11, subtract 3, then divide by 2.",
    );
    expect(text).not.toContain("student-1");
  });

  it("returns no AI text when the reply fails the checks", async () => {
    reply = JSON.stringify({
      explanation: "See https://example.com for more.",
      example: "",
    });
    expect(await explainLesson(deps, "student-1", "ALG-004-L01")).toMatchObject(
      { ok: true, ai: null },
    );
  });

  it("refuses unknown lessons before counting anything", async () => {
    expect(await explainLesson(deps, "student-1", "NOPE")).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(await deps.usage.usedOn("student-1", "2026-12-15")).toBe(0);
  });

  it("uses the same checks as every AI request", async () => {
    await deps.settings.setStudentAgreed("student-1", null, now);
    expect(await explainLesson(deps, "student-1", "ALG-004-L01")).toEqual({
      ok: false,
      error: "not_agreed",
    });
    await deps.settings.setTutorOn("student-1", false, now);
    expect(await explainLesson(deps, "student-1", "ALG-004-L01")).toEqual({
      ok: false,
      error: "tutor_off",
    });
    expect(sent).toHaveLength(0);
  });
});

describe("parseExplain", () => {
  it("accepts a short explanation and example", () => {
    expect(parseExplain(goodReply)).toEqual(JSON.parse(goodReply));
  });

  it("rejects missing, overlong, linked or marked-up replies", () => {
    expect(parseExplain("Sure! Here is an idea.")).toBeNull();
    expect(parseExplain(JSON.stringify({ explanation: "" }))).toBeNull();
    expect(
      parseExplain(JSON.stringify({ explanation: "a".repeat(901) })),
    ).toBeNull();
    expect(
      parseExplain(
        JSON.stringify({ explanation: "Fine.", example: "<b>x</b> = 2" }),
      ),
    ).toBeNull();
  });
});

describe("lessonPlainText", () => {
  it("flattens headings, paragraphs, lists and tables", () => {
    expect(
      lessonPlainText([
        { type: "heading", level: 2, content: [{ type: "text", text: "A" }] },
        {
          type: "list",
          ordered: false,
          items: [[{ type: "strong", text: "b" }]],
        },
        {
          type: "table",
          header: [
            [{ type: "text", text: "x" }],
            [{ type: "text", text: "y" }],
          ],
          rows: [
            [[{ type: "code", text: "1" }], [{ type: "code", text: "2" }]],
          ],
        },
      ]),
    ).toBe("A\n- b\nx | y\n1 | 2");
  });
  it("gives the AI a graph's description, not its data", () => {
    expect(
      lessonPlainText([
        {
          type: "graph",
          graph: {
            kind: "bar",
            description: "12 dogs and 9 cats.",
            y: { min: 0, max: 12, step: 2 },
            bars: [{ label: "Dog", value: 12 }],
          },
        },
      ]),
    ).toBe("Graph: 12 dogs and 9 cats.");
  });
});
