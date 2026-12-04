import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

import type { PinHasher } from "@/modules/identity/pin";

/** scrypt cost parameters (OWASP minimum: N=2^17 with r=8, or equivalent). */
export interface ScryptParams {
  N: number;
  r: number;
  p: number;
}

export const defaultScryptParams: ScryptParams = { N: 2 ** 17, r: 8, p: 1 };
const keyLength = 32;

function derive(pin: string, salt: Buffer, { N, r, p }: ScryptParams) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      pin,
      salt,
      keyLength,
      { N, r, p, maxmem: 256 * N * r },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

/**
 * Salted scrypt hashes in the form `scrypt$N$r$p$salt$hash` (base64), so
 * the cost can be raised later without breaking stored hashes.
 */
export function createScryptPinHasher(
  params: ScryptParams = defaultScryptParams,
): PinHasher {
  return {
    async hash(pin) {
      const salt = randomBytes(16);
      const key = await derive(pin, salt, params);
      return [
        "scrypt",
        params.N,
        params.r,
        params.p,
        salt.toString("base64"),
        key.toString("base64"),
      ].join("$");
    },

    async verify(pin, stored) {
      const [scheme, N, r, p, salt, hash] = stored.split("$");
      if (scheme !== "scrypt" || !salt || !hash) return false;
      const expected = Buffer.from(hash, "base64");
      const actual = await derive(pin, Buffer.from(salt, "base64"), {
        N: Number(N),
        r: Number(r),
        p: Number(p),
      });
      return (
        actual.length === expected.length && timingSafeEqual(actual, expected)
      );
    },
  };
}
