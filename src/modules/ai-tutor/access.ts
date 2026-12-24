import {
  type AssessmentRepository,
  isOver,
} from "@/modules/exam-preparation/assessments";

import { type AiTutorSettingsRepository, tutorAllowed } from "./settings";
import { aiUsageRules, type AiUsageRepository, usageDayOf } from "./usage";

export interface AiAccessDeps {
  assessments: AssessmentRepository;
  usage: AiUsageRepository;
  settings: AiTutorSettingsRepository;
  /** Whether any approved provider has keys in this environment. */
  available: () => boolean;
  now: Date;
}

export type AiAccessRefusal =
  "in_assessment" | "tutor_off" | "not_agreed" | "unavailable" | "daily_limit";

/**
 * The checks every AI tutor request passes before anything is sent
 * (ADR-019), in order: no timed check or mock exam in progress
 * (ADR-018); the parent turned the tutor on; the student agreed
 * (ADR-025); a provider is configured; and the daily allowance, counted last so refusals cost nothing.
 */
export async function beginAiRequest(
  deps: AiAccessDeps,
  studentId: string,
): Promise<
  { ok: true; remaining: number } | { ok: false; error: AiAccessRefusal }
> {
  const running = await deps.assessments.findInProgress(studentId);
  if (running && !isOver(running, deps.now)) {
    return { ok: false, error: "in_assessment" };
  }
  const settings = await deps.settings.get(studentId);
  if (!settings.tutorOn) return { ok: false, error: "tutor_off" };
  if (!tutorAllowed(settings)) return { ok: false, error: "not_agreed" };
  if (!deps.available()) return { ok: false, error: "unavailable" };
  const usage = await deps.usage.consume(
    studentId,
    usageDayOf(deps.now),
    aiUsageRules.dailyLimit,
  );
  if (!usage.allowed) return { ok: false, error: "daily_limit" };
  return { ok: true, remaining: usage.remaining };
}
