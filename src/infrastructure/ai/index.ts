import "server-only";

import {
  askProviders,
  type ChatMessage,
  type GatewayResult,
} from "@/modules/ai-tutor/gateway";

import { getServerEnv } from "../config/server-env";
import { providersFrom } from "./providers";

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
