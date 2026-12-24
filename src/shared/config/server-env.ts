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

/** Where the app reads curriculum content from (ADR-002). */
export const curriculumSources = ["files", "firestore"] as const;
export type CurriculumSource = (typeof curriculumSources)[number];

/** AI providers approved in ADR-019, in the order they are tried. */
export const aiProviderNames = ["groq", "cloudflare"] as const;
export type AiProviderName = (typeof aiProviderNames)[number];

const secret = z.string().trim().min(1).optional();
const modelList = z
  .string()
  .regex(/^[A-Za-z0-9@/._:, -]+$/, "must be model names, comma-separated")
  .optional();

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
  /** Firebase web API key: an identifier, not a secret. */
  FIREBASE_WEB_API_KEY: z
    .string()
    .regex(/^[A-Za-z0-9_-]{20,100}$/, "must be a Firebase web API key")
    .optional(),
  FIREBASE_AUTH_DOMAIN: z
    .string()
    .regex(/^[a-z0-9.-]+$/, "must be a host name, such as x.firebaseapp.com")
    .optional(),
  /** Service account key JSON, raw or base64-encoded. Secret. */
  FIREBASE_SERVICE_ACCOUNT_KEY: z.string().min(1).optional(),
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
  /** The one address that may open the admin pages (ADR-027). */
  ADMIN_EMAIL: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "must be one valid email address" }))
    .optional(),
  CURRICULUM_SOURCE: z
    .enum(curriculumSources, {
      error: `must be one of: ${curriculumSources.join(", ")}`,
    })
    .default("files"),
  PIN_PEPPER: z
    .string()
    .min(32, "must be at least 32 characters (use a random secret)")
    .optional(),
  /** ADR-019: which approved AI providers may be used. Default: all. */
  AI_PROVIDERS: z
    .string()
    .transform((value) =>
      value
        .split(",")
        .map((name) => name.trim().toLowerCase())
        .filter(Boolean),
    )
    .pipe(
      z.array(
        z.enum(aiProviderNames, {
          error: `may only list: ${aiProviderNames.join(", ")}`,
        }),
      ),
    )
    .optional(),
  GROQ_API_KEY: secret,
  GROQ_MODEL: modelList,
  CLOUDFLARE_ACCOUNT_ID: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{32}$/i, "must be a Cloudflare account ID")
    .optional(),
  CLOUDFLARE_API_TOKEN: secret,
  CLOUDFLARE_MODEL: modelList,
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
  /** The admin account's address (ADR-027). Unset: no admin pages. */
  adminEmail: string | undefined;
  /**
   * "firestore": the imported, versioned copy (authoritative, ADR-002).
   * "files": the Git authoring copy, until content has been imported.
   */
  curriculumSource: CurriculumSource;
  /** Set only when a real (non-production) Firebase project is configured. */
  firebaseProject: FirebaseProjectConfig | undefined;
  /** AI tutor providers (ADR-019). Keys are secrets: never log them. */
  ai: AiSettings;
}

export interface AiSettings {
  /** Approved providers this environment may use, in order. */
  enabled: readonly AiProviderName[];
  groq: { apiKey: string; models: string | undefined } | undefined;
  cloudflare:
    | { accountId: string; apiToken: string; models: string | undefined }
    | undefined;
}

export interface FirebaseProjectConfig {
  projectId: string;
  webApiKey: string;
  authDomain: string;
  /** Secret: server-only. */
  serviceAccount: { clientEmail: string; privateKey: string };
}

const serviceAccountSchema = z.object({
  type: z.literal("service_account"),
  project_id: z.string(),
  client_email: z.email(),
  private_key: z.string().startsWith("-----BEGIN PRIVATE KEY-----"),
});

/** Reads a service account key given as JSON or base64-encoded JSON. */
export function parseServiceAccount(value: string) {
  const json = value.trim().startsWith("{")
    ? value
    : Buffer.from(value, "base64").toString("utf8");
  try {
    const parsed = serviceAccountSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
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

  // A production site with Firebase serves only the imported, versioned
  // curriculum (ADR-002). Without Firebase it can serve nobody, and Vercel
  // still builds Production on every merge to main, so it must build.
  if (
    appEnv === "production" &&
    parsed.FIREBASE_PROJECT_ID &&
    parsed.CURRICULUM_SOURCE !== "firestore"
  ) {
    issues.push({
      variable: "CURRICULUM_SOURCE",
      problem: 'must be "firestore" in production (ADR-002)',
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

  const realProjectId = parsed.FIREBASE_USE_EMULATORS
    ? undefined
    : parsed.FIREBASE_PROJECT_ID;
  let firebaseProject: FirebaseProjectConfig | undefined;

  if (realProjectId) {
    const required = (variable: string, present: unknown) => {
      if (!present) {
        issues.push({
          variable,
          problem: "is required when FIREBASE_PROJECT_ID names a real project",
        });
      }
    };
    // Real PIN hashes must be peppered (ADR-009).
    required("PIN_PEPPER", parsed.PIN_PEPPER);
    required("PARENT_SIGN_UP_ALLOWLIST", parsed.PARENT_SIGN_UP_ALLOWLIST);
    required("FIREBASE_WEB_API_KEY", parsed.FIREBASE_WEB_API_KEY);
    required(
      "FIREBASE_SERVICE_ACCOUNT_KEY",
      parsed.FIREBASE_SERVICE_ACCOUNT_KEY,
    );

    // Automated tests never touch a real project; production Firebase
    // is not approved yet (CLAUDE.md: production deploys need approval).
    if (appEnv === "test" || appEnv === "production") {
      issues.push({
        variable: "FIREBASE_PROJECT_ID",
        problem: `a real Firebase project is not allowed in ${appEnv}`,
      });
    }

    const account = parsed.FIREBASE_SERVICE_ACCOUNT_KEY
      ? parseServiceAccount(parsed.FIREBASE_SERVICE_ACCOUNT_KEY)
      : null;
    if (parsed.FIREBASE_SERVICE_ACCOUNT_KEY && !account) {
      issues.push({
        variable: "FIREBASE_SERVICE_ACCOUNT_KEY",
        problem: "must be a service account key (JSON or base64 JSON)",
      });
    } else if (account && account.project_id !== realProjectId) {
      issues.push({
        variable: "FIREBASE_SERVICE_ACCOUNT_KEY",
        problem: "belongs to a different project than FIREBASE_PROJECT_ID",
      });
    }

    if (account && parsed.FIREBASE_WEB_API_KEY) {
      firebaseProject = {
        projectId: realProjectId,
        webApiKey: parsed.FIREBASE_WEB_API_KEY,
        authDomain:
          parsed.FIREBASE_AUTH_DOMAIN ?? `${realProjectId}.firebaseapp.com`,
        serviceAccount: {
          clientEmail: account.client_email,
          privateKey: account.private_key,
        },
      };
    }
  }

  if (
    Boolean(parsed.CLOUDFLARE_ACCOUNT_ID) !==
    Boolean(parsed.CLOUDFLARE_API_TOKEN)
  ) {
    issues.push({
      variable: parsed.CLOUDFLARE_ACCOUNT_ID
        ? "CLOUDFLARE_API_TOKEN"
        : "CLOUDFLARE_ACCOUNT_ID",
      problem: "is required with the other Cloudflare setting",
    });
  }

  if (issues.length > 0) {
    throw new EnvValidationError(issues);
  }

  const enabled = new Set(parsed.AI_PROVIDERS ?? aiProviderNames);

  return {
    appEnv,
    logLevel: parsed.LOG_LEVEL,
    firebaseUseEmulators: parsed.FIREBASE_USE_EMULATORS,
    firebaseProjectId: parsed.FIREBASE_USE_EMULATORS
      ? (parsed.FIREBASE_PROJECT_ID ?? emulatorProjectId)
      : parsed.FIREBASE_PROJECT_ID,
    pinPepper: parsed.PIN_PEPPER,
    curriculumSource: parsed.CURRICULUM_SOURCE,
    parentSignUpAllowlist: parsed.PARENT_SIGN_UP_ALLOWLIST,
    adminEmail: parsed.ADMIN_EMAIL,
    firebaseProject,
    ai: {
      enabled: aiProviderNames.filter((name) => enabled.has(name)),
      groq: parsed.GROQ_API_KEY
        ? { apiKey: parsed.GROQ_API_KEY, models: parsed.GROQ_MODEL }
        : undefined,
      cloudflare:
        parsed.CLOUDFLARE_ACCOUNT_ID && parsed.CLOUDFLARE_API_TOKEN
          ? {
              accountId: parsed.CLOUDFLARE_ACCOUNT_ID,
              apiToken: parsed.CLOUDFLARE_API_TOKEN,
              models: parsed.CLOUDFLARE_MODEL,
            }
          : undefined,
    },
  };
}
