import { describe, expect, it } from "vitest";

import { orderForPractice } from "./practice-order";

const questions = ["core-1", "core-2", "apply-1", "challenge-1"].map((id) => ({
  id,
}));

const order = (answered: string[]) =>
  orderForPractice(questions, new Set(answered)).map(
    ({ question, review }) => `${question.id}${review ? " (review)" : ""}`,
  );

describe("orderForPractice", () => {
  it("keeps teaching order for a student who has not answered any", () => {
    expect(order([])).toEqual(["core-1", "core-2", "apply-1", "challenge-1"]);
  });

  it("moves questions answered on their own to the end, as review", () => {
    expect(order(["core-1", "core-2"])).toEqual([
      "apply-1",
      "challenge-1",
      "core-1 (review)",
      "core-2 (review)",
    ]);
  });

  it("reviews everything in teaching order once all are answered", () => {
    expect(order(["challenge-1", "core-1", "apply-1", "core-2"])).toEqual([
      "core-1 (review)",
      "core-2 (review)",
      "apply-1 (review)",
      "challenge-1 (review)",
    ]);
  });
});
