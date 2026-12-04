import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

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

export interface ScryptPinHasherOptions {
  params?: ScryptParams;
  /**
   * Server-only secret mixed into every new hash, so a leaked database
   * alone is not enough to guess PINs offline. Required with a real
   * Firebase project (PIN_PEPPER); absent with the emulators.
   */
  pepper?: string;
}

const plainScheme = "scrypt";
const pepperedScheme = "scrypt-hmac";

/**
 * Salted scrypt hashes in the form `scheme$N$r$p$salt$hash` (base64), so
 * the cost can be raised later without breaking stored hashes. With a
 * pepper the scheme is `scrypt-hmac` and scrypt hashes
 * HMAC-SHA256(pepper, pin) instead of the PIN itself.
 */
export function createScryptPinHasher({
  params = defaultScryptParams,
  pepper,
}: ScryptPinHasherOptions = {}): PinHasher {
  const peppered = (pin: string, key: string) =>
    createHmac("sha256", key).update(pin).digest("base64");

  return {
    async hash(pin) {
      const salt = randomBytes(16);
      const key = await derive(
        pepper ? peppered(pin, pepper) : pin,
        salt,
        params,
      );
      return [
        pepper ? pepperedScheme : plainScheme,
        params.N,
        params.r,
        params.p,
        salt.toString("base64"),
        key.toString("base64"),
      ].join("$");
    },

    async verify(pin, stored) {
      const [scheme, N, r, p, salt, hash] = stored.split("$");
      if (!salt || !hash) return false;
      let input: string;
      if (scheme === plainScheme) input = pin;
      else if (scheme === pepperedScheme && pepper)
        input = peppered(pin, pepper);
      else return false;
      const expected = Buffer.from(hash, "base64");
      const actual = await derive(input, Buffer.from(salt, "base64"), {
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
