import "server-only";

import {
  askProviders,
  type ChatMessage,
  type GatewayResult,
} from "@/modules/ai-tutor/gateway";

import { getAuthGateway, rateLimitOptions } from "../auth";
import { getServerEnv } from "../config/server-env";
import { getAiTutorSettings, getIdentityRepositories } from "../repositories";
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

export function getAiTutorRoutes() {
  return createAiTutorRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    links: () => getIdentityRepositories().parentStudentLinks,
    settings: getAiTutorSettings,
  });
}
