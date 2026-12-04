/**
 * Runs once when a Next.js server instance starts. Validating configuration
 * here makes the server fail fast instead of serving requests with an
 * invalid environment.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getServerEnv } = await import("@/infrastructure/config/server-env");
    getServerEnv();
  }
}
