import { beforeEach, describe, expect, it } from "vitest";

import type { AiTutorSettingsRepository } from "@/modules/ai-tutor/settings";

const at = new Date("2026-12-15T09:00:00Z");

/** Behaviour every AiTutorSettingsRepository must have (ADR-019). */
export function describeAiTutorSettingsContract(
  name: string,
  setup: () => Promise<AiTutorSettingsRepository>,
) {
  describe(`${name} AI tutor settings`, () => {
    let settings: AiTutorSettingsRepository;

    beforeEach(async () => {
      settings = await setup();
    });

    it("is off until a parent turns it on", async () => {
      expect(await settings.get("student-1")).toEqual({
        tutorOn: false,
        updatedAt: null,
      });
    });

    it("stores the switch per student", async () => {
      expect(await settings.setTutorOn("student-1", true, at)).toEqual({
        tutorOn: true,
        updatedAt: at,
      });
      expect(await settings.get("student-1")).toEqual({
        tutorOn: true,
        updatedAt: at,
      });
      expect((await settings.get("student-2")).tutorOn).toBe(false);
      await settings.setTutorOn("student-1", false, at);
      expect((await settings.get("student-1")).tutorOn).toBe(false);
    });

    it("forgets the switch when the student is deleted", async () => {
      await settings.setTutorOn("student-1", true, at);
      await settings.setTutorOn("student-2", true, at);
      await settings.deleteForStudent("student-1");
      expect((await settings.get("student-1")).tutorOn).toBe(false);
      expect((await settings.get("student-2")).tutorOn).toBe(true);
    });
  });
}
