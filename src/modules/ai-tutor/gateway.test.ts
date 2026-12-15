import { describe, expect, it } from "vitest";

import {
  askProviders,
  jsonObjectIn,
  type ChatProvider,
  type FetchLike,
} from "./gateway";

const provider = (name: string, models: string[]): ChatProvider => ({
  name,
  url: `https://${name}.test/chat`,
  key: `secret-key-${name}`,
  models,
});

const reply = (content: string) => ({
  ok: true,
  status: 200,
  json: async () => ({ choices: [{ message: { content } }] }),
});
const failure = (status: number) => ({
  ok: false,
  status,
  json: async () => ({ error: { message: "secret-key-a rejected" } }),
});

/** Answers each call in turn and records what was sent. */
function fakeFetch(
  answers: (Awaited<ReturnType<FetchLike>> | Error)[],
): FetchLike & { calls: { url: string; body: Record<string, unknown> }[] } {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const fn = (async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) as Record<string, unknown> });
    const next = answers.shift();
    if (!next) throw new Error("no more answers");
    if (next instanceof Error) throw next;
    return next;
  }) as FetchLike & { calls: typeof calls };
  fn.calls = calls;
  return fn;
}

const accept = (text: string) => (text.startsWith("good") ? text : null);
const messages = [{ role: "user" as const, content: "hi" }];

describe("askProviders", () => {
  it("returns the first readable answer, trying models then providers in order", async () => {
    const fetch = fakeFetch([
      failure(500),
      reply("rubbish"),
      reply("good answer"),
    ]);
    const result = await askProviders(
      [provider("a", ["m1", "m2"]), provider("b", ["m3"])],
      messages,
      accept,
      { fetch },
    );
    expect(result).toEqual({
      ok: true,
      value: "good answer",
      provider: "b",
      model: "m3",
      tried: ["a/m1:500", "a/m2:unreadable"],
    });
    expect(fetch.calls.map((call) => [call.url, call.body.model])).toEqual([
      ["https://a.test/chat", "m1"],
      ["https://a.test/chat", "m2"],
      ["https://b.test/chat", "m3"],
    ]);
  });

  it("skips a provider's other models when its key is refused", async () => {
    const fetch = fakeFetch([failure(401), reply("good")]);
    const result = await askProviders(
      [provider("a", ["m1", "m2"]), provider("b", ["m3"])],
      messages,
      accept,
      { fetch },
    );
    expect(result.ok).toBe(true);
    expect(result.tried).toEqual(["a/m1:401"]);
  });

  it("reports timeouts and errors without keys or reply text", async () => {
    const timeout = Object.assign(new Error("slow"), { name: "TimeoutError" });
    const fetch = fakeFetch([timeout, new Error("secret-key-b leaked?")]);
    const result = await askProviders(
      [provider("a", ["m1"]), provider("b", ["m2"])],
      messages,
      accept,
      { fetch },
    );
    expect(result).toEqual({
      ok: false,
      tried: ["a/m1:timeout", "b/m2:error"],
    });
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("sends nothing when no provider is configured", async () => {
    const fetch = fakeFetch([]);
    expect(await askProviders([], messages, accept, { fetch })).toEqual({
      ok: false,
      tried: [],
    });
    expect(fetch.calls).toHaveLength(0);
  });

  it("uses max_completion_tokens and extra fields for reasoning models", async () => {
    const fetch = fakeFetch([reply("good")]);
    await askProviders(
      [
        {
          ...provider("a", ["m1"]),
          extra: { reasoning_effort: "low" },
          maxCompletionTokens: 1500,
        },
      ],
      messages,
      accept,
      { fetch },
    );
    expect(fetch.calls[0]?.body).toMatchObject({
      max_completion_tokens: 1500,
      reasoning_effort: "low",
    });
    expect(fetch.calls[0]?.body).not.toHaveProperty("max_tokens");
  });
});

describe("jsonObjectIn", () => {
  it("finds the object inside fences or text, and nothing else", () => {
    expect(jsonObjectIn('```json\n{"why":"x"}\n```')).toEqual({ why: "x" });
    expect(jsonObjectIn("no json")).toBeNull();
    expect(jsonObjectIn("{broken")).toBeNull();
    expect(jsonObjectIn("[1]")).toBeNull();
  });
});
