import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryPracticeProgress } from "@/modules/assessment/in-memory-progress";
import { buildCatalog, staticCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";
import { createInMemoryAssessments } from "@/modules/exam-preparation/in-memory-assessments";

import {
  tutorTestCatalog,
  tutorTestQuestion as question,
} from "../../../tests/fixtures/ai-tutor-catalog";
import type { ChatMessage } from "./gateway";
import { createInMemoryAiTutorSettings } from "./in-memory-settings";
import { createInMemoryAiUsage } from "./in-memory-usage";
import { aiUsageRules } from "./usage";
import { explainWrongAnswer, type WhyWrongDeps } from "./why-wrong-service";

const now = new Date("2026-12-15T10:00:00Z");
const wrong = { response: { type: "text" as const, text: "x = 25" } };
const goodReply = JSON.stringify({
  why: "You added 5 instead of taking it away. Subtract 5 from 20 to get 15, then divide by 3.",
  tip: "Undo each step in reverse order.",
});

const biologyQuestion: Question = {
  id: "CEL-001-Q001",
  objectiveId: "CEL-001",
  difficulty: "core",
  prompt: "Which part of a cell controls what it does?",
  answer: {
    type: "multiple_choice",
    options: ["The nucleus", "The cell membrane"],
    correctOptionIndex: 0,
  },
  explanation: "The nucleus controls the cell.",
  hints: ["It holds the genetic material."],
  misconceptions: [],
  version: 1,
  status: "draft",
  origin: "human",
};

/** The maths test catalog with a one-lesson Biology subject after it. */
async function catalogWithBiology() {
  const meta = { version: 1, status: "draft", origin: "human" } as const;
  const biology = buildCatalog(
    {
      subjects: [
        {
          kind: "subject",
          id: "biology",
          name: "Biology",
          keyStage: "KS3",
          yearGroup: 8,
        },
      ],
      topics: [
        {
          kind: "topic",
          id: "cells",
          subjectId: "biology",
          name: "Cells",
          order: 1,
          objectives: [
            {
              id: "CEL-001",
              statement: "Name the parts of a cell.",
              prerequisiteIds: [],
              ...meta,
            },
          ],
        },
      ],
      lessons: [
        {
          kind: "lesson",
          id: "CEL-001-L01",
          title: "Parts of a cell",
          objectiveIds: ["CEL-001"],
          contentFile: "cells.md",
          estimatedMinutes: 20,
          ...meta,
        },
      ],
    },
    { includeUnreviewed: true },
  );
  const maths = await tutorTestCatalog().listSubjects();
  return staticCatalog([...maths, ...biology], new Map(), [
    question,
    biologyQuestion,
  ]);
}

describe("explainWrongAnswer (ADR-019 step 2)", () => {
  let deps: WhyWrongDeps;
  let sent: ChatMessage[][];
  let reply: string | null;
  let progress: ReturnType<typeof createInMemoryPracticeProgress>;

  beforeEach(async () => {
    sent = [];
    reply = goodReply;
    progress = createInMemoryPracticeProgress();
    const settings = createInMemoryAiTutorSettings();
    await settings.setTutorOn("student-1", true, now);
    await settings.setStudentAgreed("student-1", now, now);
    deps = {
      catalog: tutorTestCatalog(),
      progress,
      assessments: createInMemoryAssessments(),
      usage: createInMemoryAiUsage(),
      settings,
      available: () => true,
      ask: async (messages, parse) => {
        sent.push([...messages]);
        const value = reply === null ? null : parse(reply);
        return value
          ? { ok: true, value, provider: "fake", model: "m", tried: [] }
          : { ok: false, tried: ["fake/m:unreadable"] };
      },
      now,
    };
  });

  it("explains a wrong answer and counts it like the worked solution", async () => {
    const outcome = await explainWrongAnswer(
      deps,
      "student-1",
      question,
      wrong,
    );
    expect(outcome).toEqual({
      ok: true,
      answer: "x = 5",
      explanation: question.explanation,
      ai: {
        why: "You added 5 instead of taking it away. Subtract 5 from 20 to get 15, then divide by 3.",
        tip: "Undo each step in reverse order.",
      },
      remaining: aiUsageRules.dailyLimit - 1,
    });
    const record = await progress.get("student-1", question.id);
    expect(record?.solutionViewed).toBe(true);
  });

  it("sends only verified curriculum and the answer, never who the student is", async () => {
    await explainWrongAnswer(deps, "student-1", question, wrong);
    const text = (sent[0] ?? []).map((message) => message.content).join("\n");
    expect(text).toContain("Solve two-step linear equations.");
    expect(text).toContain("Solve 3x + 5 = 20.");
    expect(text).toContain('"""x = 25"""');
    expect(text).not.toContain("student-1");
  });

  it("names the question's own subject, taken from the catalog", async () => {
    deps.catalog = await catalogWithBiology();
    await explainWrongAnswer(deps, "student-1", question, wrong);
    await explainWrongAnswer(deps, "student-1", biologyQuestion, {
      response: { type: "choice", optionIndex: 1 },
    });
    const [maths, biology] = sent.map((messages) => messages[0]!.content);
    expect(maths).toContain("a kind mathematics tutor");
    expect(biology).toContain("a kind biology tutor");
    expect(biology).not.toContain("math");
    expect(sent[1]![1]!.content).toContain("Name the parts of a cell.");
  });

  it("falls back to the verified solution when the reply fails the checks", async () => {
    reply = JSON.stringify({ why: "Your answer is correct!", tip: "" });
    const outcome = await explainWrongAnswer(
      deps,
      "student-1",
      question,
      wrong,
    );
    expect(outcome).toMatchObject({ ok: true, answer: "x = 5", ai: null });
    expect((await progress.get("student-1", question.id))?.solutionViewed).toBe(
      true,
    );
  });

  it("refuses right and unreadable answers without counting them", async () => {
    const right = { response: { type: "text" as const, text: "x = 5" } };
    const unreadable = { response: { type: "text" as const, text: "five" } };
    expect(
      await explainWrongAnswer(deps, "student-1", question, right),
    ).toEqual({ ok: false, error: "not_wrong" });
    expect(
      await explainWrongAnswer(deps, "student-1", question, unreadable),
    ).toEqual({ ok: false, error: "invalid" });
    expect(await deps.usage.usedOn("student-1", "2026-12-15")).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("refuses while the parent's switch is off", async () => {
    await deps.settings.setTutorOn("student-1", false, now);
    expect(
      await explainWrongAnswer(deps, "student-1", question, wrong),
    ).toEqual({ ok: false, error: "tutor_off" });
    expect(sent).toHaveLength(0);
  });

  it("refuses during a timed check or mock exam", async () => {
    await deps.assessments.create({
      studentId: "student-1",
      kind: "topic_check",
      subjectId: "mathematics",
      topicIds: ["algebra"],
      examId: null,
      questions: [],
      startedAt: now,
      endsAt: new Date(now.getTime() + 20 * 60_000),
      finishedAt: null,
      results: {},
    });
    expect(
      await explainWrongAnswer(deps, "student-1", question, wrong),
    ).toEqual({ ok: false, error: "in_assessment" });
    expect(sent).toHaveLength(0);
  });

  it("refuses when no provider is configured, without counting", async () => {
    deps.available = () => false;
    expect(
      await explainWrongAnswer(deps, "student-1", question, wrong),
    ).toEqual({ ok: false, error: "unavailable" });
    expect(await deps.usage.usedOn("student-1", "2026-12-15")).toBe(0);
  });

  it("stops at the daily limit, before anything is sent or recorded", async () => {
    for (let i = 0; i < aiUsageRules.dailyLimit; i++) {
      await deps.usage.consume(
        "student-1",
        "2026-12-15",
        aiUsageRules.dailyLimit,
      );
    }
    expect(
      await explainWrongAnswer(deps, "student-1", question, wrong),
    ).toEqual({ ok: false, error: "daily_limit" });
    expect(sent).toHaveLength(0);
    expect(await progress.get("student-1", question.id)).toBeNull();
  });
});
