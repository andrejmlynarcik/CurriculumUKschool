import { describe, expect, it } from "vitest";

import {
  decideAttempt,
  isEasilyGuessedPin,
  pinSchema,
  unthrottled,
  type ThrottleState,
} from "./pin";

describe("pinSchema", () => {
  it.each(["2749", "50817", "381946", "1357"])("accepts %s", (pin) => {
    expect(pinSchema.safeParse(pin).success).toBe(true);
  });

  it.each(["123", "1234567", "12a4", " 2749", "", "２７４９"])(
    "rejects badly formed %j",
    (pin) => {
      expect(pinSchema.safeParse(pin).success).toBe(false);
    },
  );

  it.each([
    "0000",
    "1111",
    "1234",
    "4321",
    "7890",
    "0987",
    "123456",
    "1212",
    "454545",
  ])("rejects easily guessed %s", (pin) => {
    expect(isEasilyGuessedPin(pin)).toBe(true);
    expect(pinSchema.safeParse(pin).success).toBe(false);
  });
});

describe("decideAttempt", () => {
  const now = new Date("2026-12-04T12:00:00Z");
  const minutes = (m: number) => new Date(now.getTime() + m * 60_000);

  function fail(times: number, start: ThrottleState = unthrottled) {
    let state = start;
    for (let i = 0; i < times; i++) {
      const decision = decideAttempt(state, now);
      if (!decision.allowed) throw new Error("unexpectedly locked");
      state = decision.next;
    }
    return state;
  }

  it("allows four failures without locking", () => {
    expect(fail(4)).toEqual({
      failedAttempts: 4,
      lockedUntil: null,
      lockouts: 0,
    });
  });

  it("locks for 15 minutes on the fifth attempt", () => {
    const state = fail(5);

    expect(state).toEqual({
      failedAttempts: 0,
      lockedUntil: minutes(15),
      lockouts: 1,
    });
    expect(decideAttempt(state, minutes(14))).toEqual({
      allowed: false,
      lockedUntil: minutes(15),
    });
  });

  it("allows attempts again after the lockout", () => {
    const state = fail(5);

    expect(decideAttempt(state, minutes(15)).allowed).toBe(true);
  });

  it("doubles each lockout, up to 24 hours", () => {
    let state: ThrottleState = {
      failedAttempts: 4,
      lockedUntil: null,
      lockouts: 1,
    };
    let decision = decideAttempt(state, now);
    expect(decision.allowed && decision.next.lockedUntil).toEqual(minutes(30));

    state = { failedAttempts: 4, lockedUntil: null, lockouts: 20 };
    decision = decideAttempt(state, now);
    expect(decision.allowed && decision.next.lockedUntil).toEqual(
      minutes(24 * 60),
    );
  });
});
