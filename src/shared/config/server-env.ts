import { z } from "zod";

/**
 * Server-side environment configuration.
 *
 * Pure validation only: this module reads nothing from `process.env` itself,
 * so it can be tested and reused by the build-time check in next.config.ts.
 * Variables here must never use the NEXT_PUBLIC_ prefix, because that prefix
 * makes Next.js copy the value into the browser bundle.
 */

export const appEnvironments = [
  "development",
  "test",
  "preview",
  "production",
] as const;
export type AppEnvironment = (typeof appEnvironments)[number];

export const logLevels = ["debug", "info", "warn", "error"] as const;
export type LogLevel = (typeof logLevels)[number];

const booleanFlag = z
  .enum(["true", "false"], {
    error: 'must be "true" or "false"',
  })
  .default("false")
  .transform((value) => value === "true");

/** Variables read from the process environment, before rules are applied. */
export const serverEnvSchema = z.object({
  APP_ENV: z
    .enum(appEnvironments, {
      error: `must be one of: ${appEnvironments.join(", ")}`,
    })
    .optional(),
  VERCEL_ENV: z
    .enum(["development", "preview", "production"], {
      error: "must be development, preview or production (set by Vercel)",
    })
    .optional(),
  NODE_ENV: z
    .enum(["development", "test", "production"], {
      error: "must be development, test or production",
    })
    .optional(),
  LOG_LEVEL: z
    .enum(logLevels, { error: `must be one of: ${logLevels.join(", ")}` })
    .default("info"),
  FIREBASE_USE_EMULATORS: booleanFlag,
  FIREBASE_PROJECT_ID: z
    .string()
    .regex(
      /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/,
      "must be a valid Firebase project ID",
    )
    .optional(),
  PARENT_SIGN_UP_ALLOWLIST: z
    .string()
    .transform((value) =>
      value
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.email({ error: "must list valid email addresses" }))
        .min(1, "must list at least one email address"),
    )
    .optional(),
  PIN_PEPPER: z
    .string()
    .min(32, "must be at least 32 characters (use a random secret)")
    .optional(),
});

export interface ServerEnv {
  /** Which isolated environment this deployment belongs to. */
  appEnv: AppEnvironment;
  logLevel: LogLevel;
  /** Connect to local Firebase Emulators instead of a real project. */
  firebaseUseEmulators: boolean;
  /** Firebase project. Emulators always use a "demo-" project. */
  firebaseProjectId: string | undefined;
  /** Secret mixed into PIN hashes. Never log or expose it. */
  pinPepper: string | undefined;
  /**
   * Emails that may create parent accounts. Undefined means anyone,
   * which is only allowed with the emulators.
   */
  parentSignUpAllowlist: readonly string[] | undefined;
}

/** Emulator project: the "demo-" prefix guarantees no real project is used. */
export const emulatorProjectId = "demo-year8-learning";

export interface EnvIssue {
  variable: string;
  problem: string;
}

/**
 * Raised when configuration is invalid. The message names variables and
 * problems only; it never contains values, which may be secrets.
 */
export class EnvValidationError extends Error {
  readonly issues: readonly EnvIssue[];

  constructor(issues: readonly EnvIssue[]) {
    super(
      [
        "Invalid environment configuration:",
        ...issues.map((issue) => `  - ${issue.variable}: ${issue.problem}`),
        "See .env.example and docs/ENVIRONMENTS.md.",
      ].join("\n"),
    );
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

type EnvSource = Record<string, string | undefined>;

function resolveAppEnv(
  parsed: z.infer<typeof serverEnvSchema>,
): AppEnvironment {
  if (parsed.APP_ENV) return parsed.APP_ENV;
  if (parsed.VERCEL_ENV) return parsed.VERCEL_ENV;
  return parsed.NODE_ENV === "test" ? "test" : "development";
}

/** Validates the given environment and applies isolation rules. */
export function parseServerEnv(source: EnvSource): ServerEnv {
  const result = serverEnvSchema.safeParse(source);

  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((issue) => ({
        // The variable name only: never an index into its (secret) value.
        variable: String(issue.path[0] ?? "(root)"),
        problem: issue.message,
      })),
    );
  }

  const parsed = result.data;
  const appEnv = resolveAppEnv(parsed);
  const issues: EnvIssue[] = [];

  // A Vercel deployment must not claim to be a different environment,
  // for example a preview build configured as production.
  if (
    parsed.APP_ENV &&
    parsed.VERCEL_ENV &&
    parsed.APP_ENV !== parsed.VERCEL_ENV
  ) {
    issues.push({
      variable: "APP_ENV",
      problem: `does not match the Vercel environment (${parsed.VERCEL_ENV})`,
    });
  }

  if (appEnv === "production" && parsed.FIREBASE_USE_EMULATORS) {
    issues.push({
      variable: "FIREBASE_USE_EMULATORS",
      problem: "must not be true in production",
    });
  }

  if (
    parsed.FIREBASE_USE_EMULATORS &&
    parsed.FIREBASE_PROJECT_ID &&
    !parsed.FIREBASE_PROJECT_ID.startsWith("demo-")
  ) {
    issues.push({
      variable: "FIREBASE_PROJECT_ID",
      problem: 'must start with "demo-" when FIREBASE_USE_EMULATORS is true',
    });
  }

  // A real Firebase project stores real PIN hashes: they must be peppered.
  if (
    !parsed.FIREBASE_USE_EMULATORS &&
    parsed.FIREBASE_PROJECT_ID &&
    !parsed.PIN_PEPPER
  ) {
    issues.push({
      variable: "PIN_PEPPER",
      problem: "is required when FIREBASE_PROJECT_ID names a real project",
    });
  }

  if (
    !parsed.FIREBASE_USE_EMULATORS &&
    parsed.FIREBASE_PROJECT_ID &&
    !parsed.PARENT_SIGN_UP_ALLOWLIST
  ) {
    issues.push({
      variable: "PARENT_SIGN_UP_ALLOWLIST",
      problem: "is required when FIREBASE_PROJECT_ID names a real project",
    });
  }

  if (issues.length > 0) {
    throw new EnvValidationError(issues);
  }

  return {
    appEnv,
    logLevel: parsed.LOG_LEVEL,
    firebaseUseEmulators: parsed.FIREBASE_USE_EMULATORS,
    firebaseProjectId: parsed.FIREBASE_USE_EMULATORS
      ? (parsed.FIREBASE_PROJECT_ID ?? emulatorProjectId)
      : parsed.FIREBASE_PROJECT_ID,
    pinPepper: parsed.PIN_PEPPER,
    parentSignUpAllowlist: parsed.PARENT_SIGN_UP_ALLOWLIST,
  };
}
