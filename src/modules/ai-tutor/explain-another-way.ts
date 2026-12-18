/**
 * "Explain it another way" (ADR-019 step 3): the prompt and the checks
 * on the reply. The prompt carries only the verified lesson: its title,
 * objectives and text. Nothing about the student is sent.
 */
import type { LessonBlock } from "@/modules/curriculum/lesson-markdown";

import { jsonObjectIn, type ChatMessage } from "./gateway";
import { cleanText, hasLinkOrMarkup } from "./why-wrong";

export const explainRules = {
  maxLessonText: 2_000,
  maxExplanation: 900,
  maxExample: 500,
} as const;

export interface ExplainInput {
  subject: string;
  lessonTitle: string;
  objectives: readonly string[];
  lessonText: string;
}

export interface ExplainReply {
  explanation: string;
  example: string;
}

/** The lesson as plain text, one block per line. */
export function lessonPlainText(blocks: readonly LessonBlock[]): string {
  const inline = (parts: readonly { text: string }[]) =>
    parts.map((part) => part.text).join("");
  return blocks
    .map((block) => {
      switch (block.type) {
        case "heading":
        case "paragraph":
          return inline(block.content);
        case "list":
          return block.items.map((item) => `- ${inline(item)}`).join("\n");
        case "table":
          return [block.header, ...block.rows]
            .map((row) => row.map(inline).join(" | "))
            .join("\n");
        case "graph":
          return `Graph: ${block.graph.description}`;
      }
    })
    .join("\n");
}

export function explainMessages(input: ExplainInput): ChatMessage[] {
  const lessonText = input.lessonText
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .slice(0, explainRules.maxLessonText);
  return [
    {
      role: "system",
      content: [
        `You are a kind ${cleanText(input.subject, 40).toLowerCase()} tutor for a Year 8 student in England (age 12 to 13). Use UK English and simple words.`,
        "The student has read the lesson below and wants it explained another way.",
        "Explain the main idea in 3 to 5 short sentences, differently from the lesson: for example with an everyday comparison. Then give one short worked example that uses only the methods in the lesson, with every step shown.",
        "Everything you say must agree with the lesson. Do not teach other methods. No links.",
        'Answer with JSON only, no other text: {"explanation":"...","example":"..."}.',
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `Lesson: ${cleanText(input.lessonTitle, 200)}`,
        `Objectives: ${input.objectives.map((o) => cleanText(o, 300)).join("; ")}`,
        `Lesson text:\n${lessonText}`,
      ].join("\n"),
    },
  ];
}

/** The reply if it passes every check, else null. */
export function parseExplain(text: string): ExplainReply | null {
  const object = jsonObjectIn(text);
  if (!object || typeof object.explanation !== "string") return null;
  const explanation = cleanText(
    object.explanation,
    explainRules.maxExplanation + 1,
  );
  const example = cleanText(object.example, explainRules.maxExample + 1);
  if (!explanation || explanation.length > explainRules.maxExplanation) {
    return null;
  }
  if (example.length > explainRules.maxExample) return null;
  if (hasLinkOrMarkup(`${explanation} ${example}`)) return null;
  return { explanation, example };
}
