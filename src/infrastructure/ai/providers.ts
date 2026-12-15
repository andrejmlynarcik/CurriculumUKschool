import type { ChatProvider } from "@/modules/ai-tutor/gateway";
import type { AiProviderName, AiSettings } from "@/shared/config/server-env";

/**
 * The providers ADR-019 approved, in order: Groq, Cloudflare Workers AI,
 * Gemini's free tier, with Lingify's addresses and default models.
 * Paid providers are not ported; OpenRouter and a custom server stay off
 * until the product owner decides otherwise.
 */
const list = (value: string | undefined, fallback: string) =>
  (value?.trim() ? value : fallback)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/** The enabled providers that have keys, in the approved order. */
export function providersFrom(settings: AiSettings): ChatProvider[] {
  const build: Record<AiProviderName, () => ChatProvider | null> = {
    // Free tier; keeps no data by default. gpt-oss reasons, so the
    // reasoning is kept low and the budget larger (as in Lingify 3.22.0).
    groq: () =>
      settings.groq
        ? {
            name: "groq",
            url: "https://api.groq.com/openai/v1/chat/completions",
            key: settings.groq.apiKey,
            models: list(
              settings.groq.models,
              "openai/gpt-oss-120b,openai/gpt-oss-20b",
            ),
            extra: { reasoning_effort: "low" },
            maxCompletionTokens: 1500,
          }
        : null,
    // Free daily allowance; requests fail rather than cost money.
    cloudflare: () =>
      settings.cloudflare
        ? {
            name: "cloudflare",
            url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(settings.cloudflare.accountId)}/ai/v1/chat/completions`,
            key: settings.cloudflare.apiToken,
            models: list(
              settings.cloudflare.models,
              "@cf/google/gemma-4-26b-a4b-it,@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            ),
          }
        : null,
    // Free tier through Gemini's OpenAI-compatible address.
    gemini: () =>
      settings.gemini
        ? {
            name: "gemini",
            url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
            key: settings.gemini.apiKey,
            models: list(
              settings.gemini.models,
              "gemini-3.5-flash-lite,gemini-2.5-flash-lite,gemini-2.5-flash",
            ),
          }
        : null,
  };
  return settings.enabled.flatMap((name) => {
    const provider = build[name]();
    return provider ? [provider] : [];
  });
}
