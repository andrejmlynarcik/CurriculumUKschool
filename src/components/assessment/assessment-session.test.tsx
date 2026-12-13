import { describe, expect, it } from "vitest";

import { clockText } from "./assessment-session";

describe("clockText", () => {
  it("shows minutes and seconds, rounding up and never below zero", () => {
    expect(clockText(15 * 60_000)).toBe("15:00");
    expect(clockText(61_000)).toBe("1:01");
    expect(clockText(500)).toBe("0:01");
    expect(clockText(0)).toBe("0:00");
    expect(clockText(-5000)).toBe("0:00");
  });
});
