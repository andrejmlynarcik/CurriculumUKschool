import type { Instrumentation } from "next";

import {
  redactConsoleErrors,
  serverErrorEntry,
} from "@/shared/logging/server-errors";

/**
 * Runs once when a Next.js server instance starts. Validating configuration
 * here makes the server fail fast instead of serving requests with an
 * invalid environment.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getServerEnv } = await import("@/infrastructure/config/server-env");
    getServerEnv();
    // In development the full error stays in your own terminal.
    if (process.env.NODE_ENV === "production") redactConsoleErrors(console);
  }
}

/** Logs each failed request without personal details (ADR-024). */
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context,
) => {
  console.error(serverErrorEntry(error, context.routePath, request.method));
};
