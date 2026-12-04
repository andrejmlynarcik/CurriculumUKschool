import { beforeEach, describe, expect, it } from "vitest";

import type { RateLimiter } from "@/modules/identity/rate-limit";

const rule = { bucket: "contract-test", limit: 3, windowMs: 60_000 };
const start = new Date("2026-12-04T10:00:00Z");
const at = (ms: number) => new Date(start.getTime() + ms);

/** Behaviour every RateLimiter must have (in-memory and Firestore). */
export function describeRateLimiterContract(
  name: string,
  setup: () => Promise<RateLimiter>,
) {
  describe(`${name} rate limiter`, () => {
    let limiter: RateLimiter;

    beforeEach(async () => {
      limiter = await setup();
    });

    it("allows requests up to the limit, then refuses until the window ends", async () => {
      for (let i = 0; i < 3; i++) {
        expect(await limiter.consume("client-a", rule, at(i * 1000))).toEqual({
          allowed: true,
        });
      }
      expect(await limiter.consume("client-a", rule, at(10_000))).toEqual({
        allowed: false,
        retryAfterMs: 50_000,
      });
      expect(await limiter.consume("client-a", rule, at(60_000))).toEqual({
        allowed: true,
      });
    });

    it("counts clients and endpoints separately", async () => {
      for (let i = 0; i < 3; i++) {
        await limiter.consume("client-a", rule, start);
      }
      expect((await limiter.consume("client-b", rule, start)).allowed).toBe(
        true,
      );
      expect(
        (
          await limiter.consume(
            "client-a",
            { ...rule, bucket: "contract-other" },
            start,
          )
        ).allowed,
      ).toBe(true);
    });
  });
}
