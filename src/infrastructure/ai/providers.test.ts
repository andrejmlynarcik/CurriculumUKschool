import { describe, expect, it } from "vitest";

import { parseServerEnv } from "@/shared/config/server-env";

import { providersFrom } from "./providers";

const keys = {
  GROQ_API_KEY: "g-key",
  CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
  CLOUDFLARE_API_TOKEN: "cf-key",
  GEMINI_API_KEY: "ge-key",
};
const providers = (env: Record<string, string>) =>
  providersFrom(parseServerEnv(env).ai);

describe("providersFrom (ADR-019)", () => {
  it("uses the approved providers with keys, in order", () => {
    const list = providers(keys);
    expect(list.map((p) => p.name)).toEqual(["groq", "cloudflare", "gemini"]);
    expect(list[1]?.url).toBe(
      "https://api.cloudflare.com/client/v4/accounts/0123456789abcdef0123456789abcdef/ai/v1/chat/completions",
    );
  });

  it("leaves out providers without keys, and those AI_PROVIDERS does not name", () => {
    expect(providers({})).toEqual([]);
    expect(
      providers({ ...keys, AI_PROVIDERS: "gemini, Groq" }).map((p) => p.name),
    ).toEqual(["groq", "gemini"]);
  });

  it("refuses unapproved providers and half a Cloudflare setting", () => {
    expect(() => parseServerEnv({ AI_PROVIDERS: "groq,openrouter" })).toThrow(
      "AI_PROVIDERS: may only list: groq, cloudflare, gemini",
    );
    expect(() => parseServerEnv({ CLOUDFLARE_API_TOKEN: "cf-key" })).toThrow(
      "CLOUDFLARE_ACCOUNT_ID: is required with the other Cloudflare setting",
    );
  });

  it("ignores paid and unapproved providers' keys", () => {
    expect(
      providers({
        LLAMA_API_KEY: "l",
        OPENROUTER_API_KEY: "o",
        AI_BASE_URL: "https://example.test",
        AI_API_KEY: "c",
      }),
    ).toEqual([]);
  });

  it("takes comma-separated model lists", () => {
    const [groq] = providers({ GROQ_API_KEY: "g", GROQ_MODEL: "one, two" });
    expect(groq?.models).toEqual(["one", "two"]);
  });

  it("never shows a key in a validation error", () => {
    expect(() =>
      parseServerEnv({
        GROQ_API_KEY: "super-secret",
        GROQ_MODEL: "bad<model>",
      }),
    ).toThrow(/GROQ_MODEL/);
    try {
      parseServerEnv({
        GROQ_API_KEY: "super-secret",
        GROQ_MODEL: "bad<model>",
      });
    } catch (caught) {
      expect(String(caught)).not.toContain("super-secret");
    }
  });
});
