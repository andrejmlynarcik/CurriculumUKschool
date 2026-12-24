import "server-only";

import {
  askProviders,
  type ChatMessage,
  type GatewayResult,
} from "@/modules/ai-tutor/gateway";
import { tutorAllowed } from "@/modules/ai-tutor/settings";

import { getAuthGateway, rateLimitOptions } from "../auth";
import { getServerEnv } from "../config/server-env";
import { getCurriculumCatalog } from "../curriculum/catalog";
import {
  getAiTutorSettings,
  getAiUsage,
  getAssessments,
  getIdentityRepositories,
  getPracticeProgress,
} from "../repositories";
import { providersFrom } from "./providers";
import { createAiTutorRoutes } from "./tutor-routes";

/**
 * Asks the approved providers configured in this environment
 * (ADR-019). With no keys set, nothing is sent and the result is not
 * ok, so callers show verified content instead.
 */
export function askTutor<T>(
  messages: readonly ChatMessage[],
  parse: (text: string) => T | null,
): Promise<GatewayResult<T>> {
  return askProviders(providersFrom(getServerEnv().ai), messages, parse, {
    fetch: (url, init) => fetch(url, init),
  });
}

/** Whether any approved provider has keys in this environment. */
export function aiTutorAvailable(): boolean {
  return providersFrom(getServerEnv().ai).length > 0;
}

/**
 * Whether to offer "Why is my answer wrong?" to this student: their
 * parent turned the tutor on, they agreed, and a provider is configured.
 */
export async function offerAiTutor(studentId: string): Promise<boolean> {
  return (
    aiTutorAvailable() &&
    tutorAllowed(await getAiTutorSettings().get(studentId))
  );
}

export function getAiTutorRoutes() {
  return createAiTutorRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    links: () => getIdentityRepositories().parentStudentLinks,
    settings: getAiTutorSettings,
    catalog: getCurriculumCatalog,
    progress: getPracticeProgress,
    assessments: getAssessments,
    usage: getAiUsage,
    available: aiTutorAvailable,
    ask: askTutor,
  });
}
