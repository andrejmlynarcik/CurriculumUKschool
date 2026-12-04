import { describe, expect, it } from "vitest";

import { describeRateLimiterContract } from "../../../tests/contracts/rate-limiter.contract";

import {
  InMemoryRateLimiter,
  RateLimitedError,
  enforceRateLimit,
  rateLimits,
} from "./rate-limit";

describeRateLimiterContract("In-memory", async () => new InMemoryRateLimiter());

describe("enforceRateLimit", () => {
  it("throws with the time to wait once the limit is reached", async () => {
    const limiter = new InMemoryRateLimiter();
    const rule = rateLimits.studentSignIn;
    const now = new Date("2026-12-04T10:00:00Z");
    for (let i = 0; i < rule.limit; i++) {
      await enforceRateLimit(limiter, "client", rule, now);
    }

    const caught = await enforceRateLimit(limiter, "client", rule, now).catch(
      (error: unknown) => error,
    );

    expect(caught).toBeInstanceOf(RateLimitedError);
    expect((caught as RateLimitedError).retryAfterMs).toBe(rule.windowMs);
  });
});
