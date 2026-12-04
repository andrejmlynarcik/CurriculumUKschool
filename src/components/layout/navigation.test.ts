// @vitest-environment node
import { describe, expect, it } from "vitest";

import { isActivePath } from "./navigation";

describe("isActivePath", () => {
  it.each([
    ["/", "/", true],
    ["/", "/student", false],
    ["/student", "/student", true],
    ["/student", "/student/maths", true],
    ["/student", "/students", false],
    ["/parent", "/student", false],
  ])("item %s at path %s is active: %s", (href, pathname, expected) => {
    expect(isActivePath(href, pathname)).toBe(expected);
  });
});
