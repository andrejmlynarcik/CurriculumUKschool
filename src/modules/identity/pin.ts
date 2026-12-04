import { z } from "zod";

/**
 * Student PINs (ADR-001, ADR-008). 4 to 6 digits; easily guessed PINs are
 * refused. PINs are only ever stored as slow, salted hashes and attempts
 * are throttled, because a short PIN alone is weak.
 */

function isSequence(pin: string, step: 1 | -1) {
  return [...pin].every(
    (digit, i) =>
      i === 0 || (Number(digit) - Number(pin[i - 1]) - step) % 10 === 0,
  );
}

/** Same digit, straight runs (1234, 9876, 7890) or a repeated pair (1212). */
export function isEasilyGuessedPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  if (isSequence(pin, 1) || isSequence(pin, -1)) return true;
  return /^(\d\d)\1+$/.test(pin);
}

export const pinSchema = z
  .string()
  .regex(/^\d{4,6}$/, "must be 4 to 6 digits")
  .refine((pin) => !isEasilyGuessedPin(pin), {
    message: "is too easy to guess",
  });

/** One-way PIN hashing. Implementations must be slow and salted. */
export interface PinHasher {
  hash(pin: string): Promise<string>;
  verify(pin: string, hash: string): Promise<boolean>;
}

// ---------- Sign-in throttling ----------

export const maxFailedAttempts = 5;
export const baseLockoutMs = 15 * 60 * 1000;
export const maxLockoutMs = 24 * 60 * 60 * 1000;

export interface ThrottleState {
  failedAttempts: number;
  lockedUntil: Date | null;
  /** Lockouts since the last successful sign-in or PIN reset. */
  lockouts: number;
}

export const unthrottled: ThrottleState = {
  failedAttempts: 0,
  lockedUntil: null,
  lockouts: 0,
};

export type AttemptDecision =
  | { allowed: true; next: ThrottleState }
  | { allowed: false; lockedUntil: Date };

/**
 * Counts an attempt before the PIN is checked, so parallel guesses cannot
 * exceed the limit. The attempt that reaches the limit is still checked;
 * if it is wrong the student is locked out, each lockout twice as long as
 * the last (15 minutes, then 30, ... up to 24 hours).
 */
export function decideAttempt(
  state: ThrottleState,
  now: Date,
): AttemptDecision {
  if (state.lockedUntil && state.lockedUntil > now) {
    return { allowed: false, lockedUntil: state.lockedUntil };
  }
  const failedAttempts = state.failedAttempts + 1;
  if (failedAttempts < maxFailedAttempts) {
    return {
      allowed: true,
      next: { ...state, failedAttempts, lockedUntil: null },
    };
  }
  const lockout = Math.min(baseLockoutMs * 2 ** state.lockouts, maxLockoutMs);
  return {
    allowed: true,
    next: {
      failedAttempts: 0,
      lockedUntil: new Date(now.getTime() + lockout),
      lockouts: state.lockouts + 1,
    },
  };
}
