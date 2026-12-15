import { describe, expect, it } from "vitest";

import { aiUsageRules, decideUsage, usageDayOf, usageExpiresAt } from "./usage";

describe("AI usage allowance (ADR-019)", () => {
  it("allows 20 requests a day", () => {
    expect(aiUsageRules.dailyLimit).toBe(20);
    expect(decideUsage(0, 20)).toEqual({
      allowed: true,
      used: 1,
      remaining: 19,
    });
    expect(decideUsage(19, 20)).toEqual({
      allowed: true,
      used: 20,
      remaining: 0,
    });
    expect(decideUsage(20, 20)).toEqual({
      allowed: false,
      used: 20,
      remaining: 0,
    });
  });

  it("uses the London calendar day", () => {
    // 23:30 UTC in summer is already the next day in London.
    expect(usageDayOf(new Date("2027-06-01T23:30:00Z"))).toBe("2027-06-02");
    expect(usageDayOf(new Date("2027-01-01T23:30:00Z"))).toBe("2027-01-01");
  });

  it("lets counters expire two days after their day ends", () => {
    expect(usageExpiresAt("2026-12-31").toISOString()).toBe(
      "2027-01-03T00:00:00.000Z",
    );
  });
});
