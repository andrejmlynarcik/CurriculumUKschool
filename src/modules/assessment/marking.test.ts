import { describe, expect, it } from "vitest";

import { describeAnswer, markAnswer, parseNumber } from "./marking";

const text = (value: string) => ({ type: "text" as const, text: value });

describe("parseNumber", () => {
  it.each([
    ["7", 7],
    [" -5 ", -5],
    ["−5", -5],
    ["2.5", 2.5],
    [".5", 0.5],
    ["5/2", 2.5],
    ["-3/4", -0.75],
    ["£6", 6],
    ["1,000", 1000],
    ["+4", 4],
    ["36%", 36],
    ["4.5 %", 4.5],
    ["65°", 65],
  ])("reads %j as %d", (input, expected) => {
    expect(parseNumber(input)).toBe(expected);
  });

  it.each([
    "",
    "five",
    "5x",
    "1/0",
    "2..5",
    "1e3",
    "0x10",
    "Infinity",
    "%",
    "5%%",
  ])("rejects %j", (input) => {
    expect(parseNumber(input)).toBeNull();
  });
});

describe("markAnswer", () => {
  const choice = {
    type: "multiple_choice" as const,
    options: ["5n", "n + 5"],
    correctOptionIndex: 1,
  };
  const numeric = { type: "numeric" as const, value: 14, tolerance: 0 };
  const equation = {
    type: "equation_solution" as const,
    variable: "x",
    value: -5,
  };

  it("marks multiple choice by option index", () => {
    expect(markAnswer(choice, { type: "choice", optionIndex: 1 })).toEqual({
      status: "correct",
    });
    expect(markAnswer(choice, { type: "choice", optionIndex: 0 })).toEqual({
      status: "incorrect",
    });
    expect(markAnswer(choice, { type: "choice", optionIndex: 2 })).toEqual({
      status: "invalid",
      reason: "no_such_option",
    });
    expect(markAnswer(choice, text("n + 5"))).toEqual({
      status: "invalid",
      reason: "wrong_response_type",
    });
  });

  it("marks numbers exactly, or within a tolerance", () => {
    expect(markAnswer(numeric, text("14"))).toEqual({ status: "correct" });
    expect(markAnswer(numeric, text("14.0"))).toEqual({ status: "correct" });
    expect(markAnswer(numeric, text("34"))).toEqual({ status: "incorrect" });
    expect(
      markAnswer({ ...numeric, value: 3.14, tolerance: 0.01 }, text("3.141")),
    ).toEqual({ status: "correct" });
    expect(markAnswer(numeric, { type: "choice", optionIndex: 0 })).toEqual({
      status: "invalid",
      reason: "wrong_response_type",
    });
  });

  it("accepts an equation solution with or without its letter", () => {
    expect(markAnswer(equation, text("-5"))).toEqual({ status: "correct" });
    expect(markAnswer(equation, text("x = -5"))).toEqual({ status: "correct" });
    expect(markAnswer(equation, text("X=−5"))).toEqual({ status: "correct" });
    expect(markAnswer(equation, text("x = 5"))).toEqual({
      status: "incorrect",
    });
    expect(markAnswer(equation, text("y = -5"))).toEqual({
      status: "invalid",
      reason: "wrong_letter",
    });
  });

  it("asks again for empty or unreadable answers instead of marking them", () => {
    expect(markAnswer(equation, text("  "))).toEqual({
      status: "invalid",
      reason: "empty",
    });
    expect(markAnswer(equation, text("minus five"))).toEqual({
      status: "invalid",
      reason: "not_a_number",
    });
    expect(markAnswer(equation, text("x + 8 = 3"))).toEqual({
      status: "invalid",
      reason: "not_a_number",
    });
  });
});

describe("describeAnswer", () => {
  it("writes the answer as a student would", () => {
    expect(
      describeAnswer({
        type: "multiple_choice",
        options: ["a", "b"],
        correctOptionIndex: 1,
      }),
    ).toBe("b");
    expect(describeAnswer({ type: "numeric", value: 6, tolerance: 0 })).toBe(
      "6",
    );
    expect(
      describeAnswer({ type: "equation_solution", variable: "x", value: -4 }),
    ).toBe("x = -4");
  });
});
