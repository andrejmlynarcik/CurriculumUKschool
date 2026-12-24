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
        studentAgreedAt: null,
        updatedAt: null,
      });
    });

    it("stores the switch per student", async () => {
      expect(await settings.setTutorOn("student-1", true, at)).toEqual({
        tutorOn: true,
        studentAgreedAt: null,
        updatedAt: at,
      });
      expect(await settings.get("student-1")).toEqual({
        tutorOn: true,
        studentAgreedAt: null,
        updatedAt: at,
      });
      expect((await settings.get("student-2")).tutorOn).toBe(false);
      await settings.setTutorOn("student-1", false, at);
      expect((await settings.get("student-1")).tutorOn).toBe(false);
    });

    it("records the student's agreement only while the tutor is on (ADR-025)", async () => {
      const later = new Date(at.getTime() + 60_000);
      expect(await settings.setStudentAgreed("student-1", at, at)).toBeNull();
      expect((await settings.get("student-1")).studentAgreedAt).toBeNull();

      await settings.setTutorOn("student-1", true, at);
      const agreed = {
        tutorOn: true,
        studentAgreedAt: later,
        updatedAt: later,
      };
      expect(
        await settings.setStudentAgreed("student-1", later, later),
      ).toEqual(agreed);
      expect(await settings.get("student-1")).toEqual(agreed);
      expect((await settings.get("student-2")).studentAgreedAt).toBeNull();

      // The parent turns it off: the student is asked again next time.
      await settings.setTutorOn("student-1", false, later);
      await settings.setTutorOn("student-1", true, later);
      expect((await settings.get("student-1")).studentAgreedAt).toBeNull();

      // The student stops.
      await settings.setStudentAgreed("student-1", later, later);
      await settings.setStudentAgreed("student-1", null, later);
      expect(await settings.get("student-1")).toMatchObject({
        tutorOn: true,
        studentAgreedAt: null,
      });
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
