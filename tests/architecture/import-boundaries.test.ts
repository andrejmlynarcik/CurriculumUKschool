// @vitest-environment node
import path from "node:path";

import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Guards docs/ARCHITECTURE.md section 4: domain code must not depend on
// vendor SDKs or infrastructure, and UI code must not use server-only SDKs.
const eslint = new ESLint({ cwd: path.resolve(__dirname, "../..") });

async function restrictedImportMessages(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter(
    (message) => message.ruleId === "no-restricted-imports",
  );
}

describe("architecture import boundaries", () => {
  it.each([
    ["firebase/app"],
    ["firebase/firestore"],
    ["firebase-admin"],
    ["@firebase/auth"],
    ["openai"],
    ["@google/genai"],
    ["@/infrastructure/firebase/client"],
  ])("blocks %s in domain modules", async (specifier) => {
    const messages = await restrictedImportMessages(
      `import "${specifier}";\n`,
      "src/modules/identity/example.ts",
    );

    expect(messages).toHaveLength(1);
  });

  it("blocks vendor SDKs in shared code", async () => {
    const messages = await restrictedImportMessages(
      'import "firebase/app";\n',
      "src/shared/utilities/example.ts",
    );

    expect(messages).toHaveLength(1);
  });

  it("allows domain modules to import shared code", async () => {
    const messages = await restrictedImportMessages(
      'import "@/shared/validation/example";\n',
      "src/modules/curriculum/example.ts",
    );

    expect(messages).toHaveLength(0);
  });

  it.each([["firebase-admin"], ["openai"], ["@google/genai"]])(
    "blocks server-only SDK %s in UI components",
    async (specifier) => {
      const messages = await restrictedImportMessages(
        `import "${specifier}";\n`,
        "src/components/dashboard/example.tsx",
      );

      expect(messages).toHaveLength(1);
    },
  );

  it("allows infrastructure adapters to import vendor SDKs", async () => {
    const messages = await restrictedImportMessages(
      'import "firebase/app";\n',
      "src/infrastructure/firebase/example.ts",
    );

    expect(messages).toHaveLength(0);
  });
});
