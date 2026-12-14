import type { Question } from "@/modules/curriculum/schema";

/**
 * Deterministic marking (CLAUDE.md section 12). Runs on the server only:
 * answers never reach the browser before a question is marked.
 */

export type QuestionAnswer = Question["answer"];

/** What a student sends: a chosen option, or typed text. */
export type StudentResponse =
  { type: "choice"; optionIndex: number } | { type: "text"; text: string };

export type InvalidReason =
  | "empty"
  | "not_a_number"
  | "wrong_letter"
  | "no_such_option"
  | "wrong_response_type";

/** What to tell the student when an answer cannot be read. */
export const invalidAnswerMessages: Record<InvalidReason, string> = {
  empty: "Type an answer first.",
  not_a_number: "Type a number, like 7, -3 or 2.5.",
  wrong_letter:
    "Check the letter: give the value of the letter in the question.",
  no_such_option: "Choose one of the answers.",
  wrong_response_type: "Check your answer.",
};

export type MarkResult =
  | { status: "correct" | "incorrect" }
  /** Not marked: the student is asked to try again, nothing is counted. */
  | { status: "invalid"; reason: InvalidReason };

const maxTextLength = 40;

/**
 * Reads a number as a Year 8 student might type it: "-5", "−5", "2.5",
 * "5/2", "£6", "1,000", "36%", "65°". A trailing % or ° is read as part
 * of the number the question asks for, so "36%" is 36. Returns null for
 * anything else.
 */
export function parseNumber(text: string): number | null {
  const cleaned = text
    .trim()
    .replace(/[−–]/g, "-")
    .replace(/\s+/g, "")
    .replace(/^(-?)£/, "$1")
    .replace(/(\d)[%°]$/, "$1")
    .replace(/(\d),(?=\d{3}\b)/g, "$1");
  const decimal = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;
  if (decimal.test(cleaned)) return Number(cleaned);
  const fraction = /^([+-]?\d+)\/(\d+)$/.exec(cleaned);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator === 0 ? null : Number(fraction[1]) / denominator;
  }
  return null;
}

const sameNumber = (a: number, b: number, tolerance = 0) =>
  Math.abs(a - b) <= tolerance + 1e-9;

export function markAnswer(
  answer: QuestionAnswer,
  response: StudentResponse,
): MarkResult {
  if (answer.type === "multiple_choice") {
    if (response.type !== "choice") {
      return { status: "invalid", reason: "wrong_response_type" };
    }
    if (
      !Number.isInteger(response.optionIndex) ||
      response.optionIndex < 0 ||
      response.optionIndex >= answer.options.length
    ) {
      return { status: "invalid", reason: "no_such_option" };
    }
    return {
      status:
        response.optionIndex === answer.correctOptionIndex
          ? "correct"
          : "incorrect",
    };
  }

  if (response.type !== "text") {
    return { status: "invalid", reason: "wrong_response_type" };
  }
  let text = response.text.trim().slice(0, maxTextLength);
  if (text === "") return { status: "invalid", reason: "empty" };

  if (answer.type === "equation_solution") {
    // Accept "5" or "x = 5", but not an answer for a different letter.
    const withLetter = /^([a-zA-Z])\s*=\s*(.*)$/.exec(text);
    if (withLetter) {
      if (withLetter[1]?.toLowerCase() !== answer.variable) {
        return { status: "invalid", reason: "wrong_letter" };
      }
      text = withLetter[2] ?? "";
    }
  }

  const value = parseNumber(text);
  if (value === null) return { status: "invalid", reason: "not_a_number" };
  const tolerance = answer.type === "numeric" ? answer.tolerance : 0;
  return {
    status: sameNumber(value, answer.value, tolerance)
      ? "correct"
      : "incorrect",
  };
}

/** The correct answer as a student would write it, for worked solutions. */
export function describeAnswer(answer: QuestionAnswer): string {
  switch (answer.type) {
    case "multiple_choice":
      return answer.options[answer.correctOptionIndex] ?? "";
    case "numeric":
      return String(answer.value);
    case "equation_solution":
      return `${answer.variable} = ${answer.value}`;
  }
}
