// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  createScryptPinHasher,
  defaultScryptParams,
} from "./scrypt-pin-hasher";

describe("scrypt PIN hasher", () => {
  // Low cost keeps tests fast; production uses defaultScryptParams.
  const hasher = createScryptPinHasher({ N: 2 ** 10, r: 8, p: 1 });

  it("verifies the right PIN and rejects others", async () => {
    const hash = await hasher.hash("2749");

    expect(await hasher.verify("2749", hash)).toBe(true);
    expect(await hasher.verify("2748", hash)).toBe(false);
    expect(await hasher.verify("27490", hash)).toBe(false);
  });

  it("never stores the PIN and salts every hash", async () => {
    const first = await hasher.hash("2749");
    const second = await hasher.hash("2749");

    expect(first).not.toContain("2749");
    expect(first).not.toBe(second);
    expect(first).toMatch(
      /^scrypt\$1024\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/,
    );
  });

  it("rejects malformed stored hashes", async () => {
    expect(await hasher.verify("2749", "")).toBe(false);
    expect(await hasher.verify("2749", "plain$2749")).toBe(false);
  });

  it("uses a strong default cost", async () => {
    expect(defaultScryptParams.N).toBeGreaterThanOrEqual(2 ** 17);
    const strong = createScryptPinHasher();
    const started = performance.now();
    const hash = await strong.hash("2749");
    expect(await strong.verify("2749", hash)).toBe(true);
    // Report, don't assert, timing: CI machines vary.
    console.info(
      `scrypt hash+verify: ${Math.round(performance.now() - started)} ms`,
    );
  });
});
