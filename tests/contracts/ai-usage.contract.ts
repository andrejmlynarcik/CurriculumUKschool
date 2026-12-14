import { beforeEach, describe, expect, it } from "vitest";

import type { AiUsageRepository } from "@/modules/ai-tutor/usage";

/** Behaviour every AiUsageRepository must have (ADR-019). */
export function describeAiUsageContract(
  name: string,
  setup: () => Promise<AiUsageRepository>,
) {
  describe(`${name} AI usage`, () => {
    let usage: AiUsageRepository;

    beforeEach(async () => {
      usage = await setup();
    });

    it("counts requests up to the limit, then refuses without counting", async () => {
      expect(await usage.consume("student-1", "2026-12-14", 2)).toEqual({
        allowed: true,
        used: 1,
        remaining: 1,
      });
      expect(await usage.consume("student-1", "2026-12-14", 2)).toEqual({
        allowed: true,
        used: 2,
        remaining: 0,
      });
      expect(await usage.consume("student-1", "2026-12-14", 2)).toEqual({
        allowed: false,
        used: 2,
        remaining: 0,
      });
      expect(await usage.usedOn("student-1", "2026-12-14")).toBe(2);
    });

    it("counts students and days separately", async () => {
      await usage.consume("student-1", "2026-12-14", 1);
      expect((await usage.consume("student-2", "2026-12-14", 1)).allowed).toBe(
        true,
      );
      expect((await usage.consume("student-1", "2026-12-15", 1)).allowed).toBe(
        true,
      );
      expect(await usage.usedOn("student-3", "2026-12-14")).toBe(0);
    });

    it("deletes every counter for one student only", async () => {
      await usage.consume("student-1", "2026-12-14", 5);
      await usage.consume("student-1", "2026-12-15", 5);
      await usage.consume("student-2", "2026-12-14", 5);
      await usage.deleteForStudent("student-1");
      expect(await usage.usedOn("student-1", "2026-12-14")).toBe(0);
      expect(await usage.usedOn("student-1", "2026-12-15")).toBe(0);
      expect(await usage.usedOn("student-2", "2026-12-14")).toBe(1);
    });
  });
}
