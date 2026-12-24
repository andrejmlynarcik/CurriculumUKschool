import { describe, expect, it, vi } from "vitest";

import { redactConsoleErrors, serverErrorEntry } from "./server-errors";

const secret = "students/student-123 Alex answered 42";

describe("server error logging (ADR-024)", () => {
  it("logs the kind of error and the page, never the message", () => {
    const error = Object.assign(new TypeError(secret), {
      code: "not-found",
      digest: "123456",
    });
    expect(
      JSON.parse(
        serverErrorEntry(error, "/parent/students/[studentId]", "GET"),
      ),
    ).toEqual({
      event: "server_error",
      page: "/parent/students/[studentId]",
      method: "GET",
      type: "TypeError",
      code: "not-found",
      reference: "123456",
    });
  });

  it("drops anything readable hidden in the other fields", () => {
    const error = Object.assign(new Error("x"), {
      name: secret,
      code: secret,
      digest: { secret },
    });
    for (const thrown of [error, secret, { secret }, null]) {
      expect(serverErrorEntry(thrown, "/", "GET")).not.toMatch(/Alex|123/);
    }
  });

  it("cuts errors and objects given to console.error down, but keeps plain text", () => {
    const print = vi.fn();
    const target = { error: print };
    redactConsoleErrors(target);
    target.error(new RangeError(secret));
    target.error(`Failed: ${secret}`, new Error(secret));
    target.error({ secret });
    expect(JSON.stringify(print.mock.calls)).not.toMatch(/Alex|123/);
    expect(print.mock.calls[0]).toEqual([
      '{"event":"error","type":"RangeError"}',
    ]);
    target.error("Server is starting");
    expect(print).toHaveBeenLastCalledWith("Server is starting");
  });
});
