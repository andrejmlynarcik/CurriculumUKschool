import "server-only";

import { parseServerEnv, type ServerEnv } from "@/shared/config/server-env";

let cached: ServerEnv | undefined;

/**
 * Validated server configuration. Throws EnvValidationError on first use
 * if the environment is invalid. Importing this file from a Client
 * Component fails the build, so server values cannot reach the browser.
 */
export function getServerEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
