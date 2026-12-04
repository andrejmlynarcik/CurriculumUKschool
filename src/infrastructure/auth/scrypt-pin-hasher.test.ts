// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  createScryptPinHasher,
  defaultScryptParams,
} from "./scrypt-pin-hasher";

describe("scrypt PIN hasher", () => {
  // Low cost keeps tests fast; production uses defaultScryptParams.
  const testParams = { N: 2 ** 10, r: 8, p: 1 };
  const hasher = createScryptPinHasher({ params: testParams });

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

  describe("with a pepper", () => {
    const pepper = "test-pepper-0123456789abcdefghijklmnop";
    const peppered = createScryptPinHasher({ params: testParams, pepper });

    it("marks new hashes as peppered and verifies them", async () => {
      const hash = await peppered.hash("2749");

      expect(hash.startsWith("scrypt-hmac$1024$8$1$")).toBe(true);
      expect(await peppered.verify("2749", hash)).toBe(true);
      expect(await peppered.verify("2748", hash)).toBe(false);
    });

    it("cannot verify a peppered hash without the right pepper", async () => {
      const hash = await peppered.hash("2749");
      const otherPepper = createScryptPinHasher({
        params: testParams,
        pepper: "another-pepper-0123456789abcdefghijk",
      });

      expect(await hasher.verify("2749", hash)).toBe(false);
      expect(await otherPepper.verify("2749", hash)).toBe(false);
    });

    it("still verifies hashes made before the pepper was added", async () => {
      const oldHash = await hasher.hash("2749");

      expect(await peppered.verify("2749", oldHash)).toBe(true);
      expect(await peppered.verify("2748", oldHash)).toBe(false);
    });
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
