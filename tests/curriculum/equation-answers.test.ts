// @vitest-environment node
import path from "node:path";

import { describe, expect, it } from "vitest";

import { readCurriculumFiles } from "@/infrastructure/curriculum/file-source";
import { questionBankSchema, type Question } from "@/modules/curriculum/schema";

/**
 * Independent check of "Solve ..." questions (CURRICULUM_STRATEGY.md
 * section 8): substitute the stored answer into the equation in the prompt
 * and confirm both sides are equal. Uses a small arithmetic parser rather
 * than eval.
 */

type Token =
  | { type: "num"; value: number }
  | { type: "var"; name: string }
  | { type: "op"; value: string };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const text = source.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === " ") {
      i += 1;
    } else if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < text.length && /[0-9.]/.test(text[j]!)) j += 1;
      tokens.push({ type: "num", value: Number(text.slice(i, j)) });
      i = j;
    } else if (/[a-z]/.test(ch)) {
      // Implicit multiplication: "3x" -> 3 * x
      const previous = tokens.at(-1);
      if (previous && previous.type !== "op")
        tokens.push({ type: "op", value: "*" });
      tokens.push({ type: "var", name: ch });
      i += 1;
    } else if ("+-*/()".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
    } else {
      throw new Error(`Unexpected character "${ch}" in "${source}"`);
    }
  }
  return tokens;
}

function evaluate(source: string, variables: Record<string, number>): number {
  const tokens = tokenize(source);
  let position = 0;
  const peek = () => tokens[position];
  const take = () => tokens[position++];

  function expression(): number {
    let value = term();
    for (
      let t = peek();
      t?.type === "op" && (t.value === "+" || t.value === "-");
      t = peek()
    ) {
      take();
      value = t.value === "+" ? value + term() : value - term();
    }
    return value;
  }
  function term(): number {
    let value = unary();
    for (
      let t = peek();
      t?.type === "op" && (t.value === "*" || t.value === "/");
      t = peek()
    ) {
      take();
      value = t.value === "*" ? value * unary() : value / unary();
    }
    return value;
  }
  function unary(): number {
    const t = peek();
    if (t?.type === "op" && t.value === "-") {
      take();
      return -unary();
    }
    return primary();
  }
  function primary(): number {
    const t = take();
    if (!t) throw new Error(`Unexpected end of "${source}"`);
    if (t.type === "num") return t.value;
    if (t.type === "var") {
      const value = variables[t.name];
      if (value === undefined)
        throw new Error(`Unknown variable ${t.name} in "${source}"`);
      return value;
    }
    if (t.value === "(") {
      const value = expression();
      take();
      return value;
    }
    throw new Error(`Unexpected "${t.value}" in "${source}"`);
  }

  const result = expression();
  if (position !== tokens.length)
    throw new Error(`Could not parse "${source}"`);
  return result;
}

const root = path.resolve(__dirname, "../../curriculum");
const equationQuestions: Question[] = readCurriculumFiles(root)
  .map((file) => questionBankSchema.safeParse(file.content))
  .flatMap((result) => (result.success ? result.data.questions : []))
  .filter((q) => q.answer.type === "equation_solution");

describe("equation answers", () => {
  it("parser sanity check", () => {
    expect(evaluate("2x - 7", { x: -4 })).toBe(-15);
    expect(evaluate("x ÷ 2 - 3", { x: 14 })).toBe(4);
    expect(evaluate("-4x", { x: -5 })).toBe(20);
  });

  it.each(equationQuestions.map((q) => [q.id, q] as const))(
    "%s: the stored answer satisfies the equation",
    (_id, question) => {
      if (question.answer.type !== "equation_solution") return;
      const match = /^Solve (.+) = (.+)\.$/.exec(question.prompt);
      expect(match, `prompt must look like "Solve ... = ...."`).not.toBeNull();

      const variables = { [question.answer.variable]: question.answer.value };
      const left = evaluate(match![1]!, variables);
      const right = evaluate(match![2]!, variables);

      expect(left).toBeCloseTo(right, 10);
    },
  );
});
