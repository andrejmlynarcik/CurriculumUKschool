import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Vendor SDKs that must stay behind infrastructure adapters
// (docs/ARCHITECTURE.md section 4).
const infrastructureSdks =
  "^(firebase|firebase-admin|@firebase/[^/]+|openai|@google/genai|@google/generative-ai)(/.*)?$";
const serverOnlySdks =
  "^(firebase-admin|openai|@google/genai|@google/generative-ai)(/.*)?$";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/modules/**/*.{ts,tsx}", "src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: infrastructureSdks,
              message:
                "Domain and shared code must not import vendor SDKs. Define an interface in the module and implement it in src/infrastructure.",
            },
            {
              group: ["@/infrastructure/*", "**/infrastructure/*"],
              message:
                "Domain and shared code must not depend on infrastructure. Inject an implementation instead.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/components/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}"],
    ignores: ["src/app/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: serverOnlySdks,
              message:
                "Server-only SDKs must not be imported by UI code. Call a server API instead.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
