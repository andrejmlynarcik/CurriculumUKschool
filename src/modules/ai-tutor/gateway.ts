/**
 * The AI tutor gateway (ADR-019), ported from Lingify's `api/_ai.js`.
 * Providers speak the OpenAI chat format and are tried in order, each
 * with its list of models; the first readable answer wins. A slow,
 * failing or unreadable answer passes the turn on; a refused key (401
 * or 403) skips the rest of that provider's models. Nothing here knows
 * about students: callers send only what ADR-019 allows.
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatProvider {
  /** Short name, as `AI_PROVIDERS` lists it. */
  name: string;
  url: string;
  /** Server-only secret. Never logged, never returned. */
  key: string;
  /** Tried in order. */
  models: readonly string[];
  /** Extra request fields, such as `reasoning_effort`. */
  extra?: Readonly<Record<string, unknown>>;
  /**
   * Reasoning models count their reasoning against the limit, so they
   * use `max_completion_tokens` with a larger budget.
   */
  maxCompletionTokens?: number;
}

export type FetchLike = (
  url: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
  },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

export const gatewayRules = {
  timeoutMs: 12_000,
  maxTokens: 400,
  temperature: 0.4,
} as const;

export type GatewayResult<T> =
  | { ok: true; value: T; provider: string; model: string; tried: string[] }
  | { ok: false; tried: string[] };

/** The reply text in an OpenAI-format answer, if any. */
function replyText(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const choices = (body as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) return null;
  const content = (choices[0] as { message?: { content?: unknown } })?.message
    ?.content;
  return typeof content === "string" ? content : null;
}

/**
 * Sends `messages` to each provider and model in turn until `parse`
 * accepts an answer. `tried` lists `provider/model:outcome` for
 * diagnosis; it never contains a key or any reply text.
 */
/** Asks the configured providers; any reply type (see askProviders). */
export type AskTutor = <T>(
  messages: readonly ChatMessage[],
  parse: (text: string) => T | null,
) => Promise<GatewayResult<T>>;

export async function askProviders<T>(
  providers: readonly ChatProvider[],
  messages: readonly ChatMessage[],
  parse: (text: string) => T | null,
  options: { fetch: FetchLike; timeoutMs?: number; maxTokens?: number },
): Promise<GatewayResult<T>> {
  const tried: string[] = [];
  const timeoutMs = options.timeoutMs ?? gatewayRules.timeoutMs;
  const maxTokens = options.maxTokens ?? gatewayRules.maxTokens;
  for (const provider of providers) {
    for (const model of provider.models) {
      const tag = `${provider.name}/${model}`;
      try {
        const response = await options.fetch(provider.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${provider.key}`,
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: gatewayRules.temperature,
            ...(provider.maxCompletionTokens
              ? { max_completion_tokens: provider.maxCompletionTokens }
              : { max_tokens: maxTokens }),
            ...provider.extra,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok) {
          tried.push(`${tag}:${response.status}`);
          if (response.status === 401 || response.status === 403) break;
          continue;
        }
        const text = replyText(await response.json());
        const value = text === null ? null : parse(text);
        if (value !== null) {
          return { ok: true, value, provider: provider.name, model, tried };
        }
        tried.push(`${tag}:unreadable`);
      } catch (caught) {
        const name = (caught as { name?: unknown } | null)?.name;
        tried.push(
          `${tag}:${name === "TimeoutError" || name === "AbortError" ? "timeout" : "error"}`,
        );
      }
    }
  }
  return { ok: false, tried };
}

/** The JSON object in a reply, even with text or code fences around it. */
export function jsonObjectIn(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value: unknown = JSON.parse(text.slice(start, end + 1));
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
