import { afterEach, describe, expect, it, vi } from "vitest";

import { TimeoutError, withTimeout } from "./with-timeout";

afterEach(() => {
  vi.useRealTimers();
});

describe("withTimeout", () => {
  it("returns the result of a call that finishes in time", async () => {
    await expect(withTimeout(Promise.resolve(42), 100, "test")).resolves.toBe(
      42,
    );
  });

  it("passes on the call's own error", async () => {
    await expect(
      withTimeout(Promise.reject(new Error("boom")), 100, "test"),
    ).rejects.toThrow("boom");
  });

  it("fails a call that takes too long", async () => {
    vi.useFakeTimers();
    const pending = withTimeout(new Promise(() => {}), 100, "Session check");
    const assertion = expect(pending).rejects.toThrow(
      new TimeoutError("Session check", 100),
    );
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
  });
});
