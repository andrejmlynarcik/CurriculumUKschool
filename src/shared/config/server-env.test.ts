// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  EnvValidationError,
  parseServerEnv,
  serverEnvSchema,
} from "./server-env";

function captureError(source: Record<string, string | undefined>) {
  try {
    parseServerEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error("Expected parseServerEnv to throw");
}

describe("parseServerEnv", () => {
  it("defaults to development with safe settings when nothing is set", () => {
    expect(parseServerEnv({})).toEqual({
      appEnv: "development",
      logLevel: "info",
      firebaseUseEmulators: false,
      firebaseProjectId: undefined,
      pinPepper: undefined,
      parentSignUpAllowlist: undefined,
      adminEmail: undefined,
      curriculumSource: "files",
      firebaseProject: undefined,
      // No keys: no AI provider is used (ADR-019).
      ai: {
        enabled: ["groq", "cloudflare"],
        groq: undefined,
        cloudflare: undefined,
      },
    });
  });

  it("reads one admin address (ADR-027)", () => {
    expect(
      parseServerEnv({ ADMIN_EMAIL: " Admin@Example.test " }),
    ).toMatchObject({ adminEmail: "admin@example.test" });
    expect(
      captureError({ ADMIN_EMAIL: "a@example.test,b@example.test" }).issues,
    ).toEqual([
      { variable: "ADMIN_EMAIL", problem: "must be one valid email address" },
    ]);
  });

  it("uses the test environment under the test runner", () => {
    expect(parseServerEnv({ NODE_ENV: "test" }).appEnv).toBe("test");
  });

  it.each([
    ["production", "production"],
    ["preview", "preview"],
    ["development", "development"],
  ] as const)("takes VERCEL_ENV=%s as the app environment", (vercel, app) => {
    expect(
      parseServerEnv({ VERCEL_ENV: vercel, CURRICULUM_SOURCE: "firestore" })
        .appEnv,
    ).toBe(app);
  });

  it("prefers an explicit APP_ENV when Vercel is not involved", () => {
    expect(parseServerEnv({ APP_ENV: "preview" }).appEnv).toBe("preview");
  });

  it("parses LOG_LEVEL and FIREBASE_USE_EMULATORS", () => {
    expect(
      parseServerEnv({ LOG_LEVEL: "debug", FIREBASE_USE_EMULATORS: "true" }),
    ).toMatchObject({ logLevel: "debug", firebaseUseEmulators: true });
  });

  it("rejects a preview deployment that claims to be production", () => {
    const error = captureError({
      APP_ENV: "production",
      VERCEL_ENV: "preview",
      CURRICULUM_SOURCE: "firestore",
    });

    expect(error.issues).toEqual([
      {
        variable: "APP_ENV",
        problem: "does not match the Vercel environment (preview)",
      },
    ]);
  });

  it("refuses Firebase Emulators in production", () => {
    const error = captureError({
      VERCEL_ENV: "production",
      FIREBASE_USE_EMULATORS: "true",
    });

    expect(error.issues[0]?.variable).toBe("FIREBASE_USE_EMULATORS");
  });

  it("reads the curriculum source, and requires Firestore in production", () => {
    expect(parseServerEnv({ CURRICULUM_SOURCE: "firestore" })).toMatchObject({
      curriculumSource: "firestore",
    });
    // Vercel builds Production on every merge, with no Firebase there yet.
    expect(parseServerEnv({ VERCEL_ENV: "production" })).toMatchObject({
      appEnv: "production",
      curriculumSource: "files",
    });
    const error = captureError({
      VERCEL_ENV: "production",
      FIREBASE_PROJECT_ID: "year8-learning",
    });
    expect(error.issues).toContainEqual({
      variable: "CURRICULUM_SOURCE",
      problem: 'must be "firestore" in production (ADR-002)',
    });
    expect(captureError({ CURRICULUM_SOURCE: "git" }).issues[0]?.variable).toBe(
      "CURRICULUM_SOURCE",
    );
  });

  it("uses the demo project when emulators are on", () => {
    expect(
      parseServerEnv({ FIREBASE_USE_EMULATORS: "true" }).firebaseProjectId,
    ).toBe("demo-year8-learning");
  });

  it("refuses a real project ID together with emulators", () => {
    const error = captureError({
      FIREBASE_USE_EMULATORS: "true",
      FIREBASE_PROJECT_ID: "year8-production",
    });

    expect(error.issues[0]?.variable).toBe("FIREBASE_PROJECT_ID");
  });

  describe("with a real (test) Firebase project", () => {
    const privateKey =
      "-----BEGIN PRIVATE KEY-----\nnot-a-real-key\n-----END PRIVATE KEY-----\n";
    const serviceAccount = (projectId = "year8-learning-test") =>
      JSON.stringify({
        type: "service_account",
        project_id: projectId,
        client_email: `server@${projectId}.iam.gserviceaccount.com`,
        private_key: privateKey,
      });
    const realProject = {
      VERCEL_ENV: "preview",
      FIREBASE_PROJECT_ID: "year8-learning-test",
      FIREBASE_WEB_API_KEY: "AIzaSyTESTONLY-0123456789abcdefghij",
      FIREBASE_SERVICE_ACCOUNT_KEY: serviceAccount(),
      PIN_PEPPER: "p".repeat(40),
      PARENT_SIGN_UP_ALLOWLIST: "parent@example.test",
    };
    const without = (name: keyof typeof realProject) =>
      Object.fromEntries(
        Object.entries(realProject).filter(([key]) => key !== name),
      );

    it("builds the project settings, with a default auth domain", () => {
      expect(parseServerEnv(realProject).firebaseProject).toEqual({
        projectId: "year8-learning-test",
        webApiKey: realProject.FIREBASE_WEB_API_KEY,
        authDomain: "year8-learning-test.firebaseapp.com",
        serviceAccount: {
          clientEmail: "server@year8-learning-test.iam.gserviceaccount.com",
          privateKey,
        },
      });
    });

    it("accepts a base64-encoded service account key", () => {
      const env = parseServerEnv({
        ...realProject,
        FIREBASE_SERVICE_ACCOUNT_KEY:
          Buffer.from(serviceAccount()).toString("base64"),
      });
      expect(env.firebaseProject?.serviceAccount.privateKey).toBe(privateKey);
    });

    it.each([
      "PIN_PEPPER",
      "PARENT_SIGN_UP_ALLOWLIST",
      "FIREBASE_WEB_API_KEY",
      "FIREBASE_SERVICE_ACCOUNT_KEY",
    ] as const)("requires %s", (name) => {
      expect(
        captureError(without(name)).issues.map((issue) => issue.variable),
      ).toEqual([name]);
    });

    it.each(["production", "test"] as const)("is refused in %s", (appEnv) => {
      const error = captureError({
        ...without("VERCEL_ENV"),
        APP_ENV: appEnv,
        CURRICULUM_SOURCE: "firestore",
      });
      expect(error.issues.map((issue) => issue.variable)).toEqual([
        "FIREBASE_PROJECT_ID",
      ]);
    });

    it("refuses a key for another project, or something else entirely", () => {
      for (const key of [serviceAccount("year8-production"), "garbage"]) {
        const error = captureError({
          ...realProject,
          FIREBASE_SERVICE_ACCOUNT_KEY: key,
        });
        expect(error.issues.map((issue) => issue.variable)).toEqual([
          "FIREBASE_SERVICE_ACCOUNT_KEY",
        ]);
        expect(error.message).not.toContain("not-a-real-key");
        expect(error.message).not.toContain("garbage");
      }
    });

    it("is not used with the emulators", () => {
      expect(
        parseServerEnv({ FIREBASE_USE_EMULATORS: "true" }).firebaseProject,
      ).toBeUndefined();
    });
  });

  it("reads the allowlist as trimmed, lower-case emails", () => {
    expect(
      parseServerEnv({
        PARENT_SIGN_UP_ALLOWLIST: " Parent@Example.test, second@example.test,",
      }).parentSignUpAllowlist,
    ).toEqual(["parent@example.test", "second@example.test"]);
  });

  it.each(["", " , ", "not-an-email"])(
    "refuses an allowlist of %j",
    (value) => {
      const error = captureError({ PARENT_SIGN_UP_ALLOWLIST: value });
      expect(error.issues[0]?.variable).toBe("PARENT_SIGN_UP_ALLOWLIST");
      if (value === "not-an-email") {
        expect(error.message).not.toContain(value);
      }
    },
  );

  it("refuses a short PIN pepper and never shows it", () => {
    const error = captureError({ PIN_PEPPER: "too-short-pepper" });

    expect(error.issues[0]?.variable).toBe("PIN_PEPPER");
    expect(error.message).not.toContain("too-short-pepper");
  });

  it("reports every invalid variable at once", () => {
    const error = captureError({
      APP_ENV: "staging",
      LOG_LEVEL: "verbose",
      FIREBASE_USE_EMULATORS: "yes",
    });

    expect(error.issues.map((issue) => issue.variable).sort()).toEqual([
      "APP_ENV",
      "FIREBASE_USE_EMULATORS",
      "LOG_LEVEL",
    ]);
  });

  it("never includes variable values in the error message", () => {
    const secretLookingValue = "sk-should-never-be-logged";
    const error = captureError({ LOG_LEVEL: secretLookingValue });

    expect(error.message).toContain("LOG_LEVEL");
    expect(error.message).not.toContain(secretLookingValue);
  });
});

describe("serverEnvSchema", () => {
  it("contains no NEXT_PUBLIC_ variables, which would reach the browser", () => {
    const publicKeys = Object.keys(serverEnvSchema.shape).filter((key) =>
      key.startsWith("NEXT_PUBLIC_"),
    );

    expect(publicKeys).toEqual([]);
  });
});
