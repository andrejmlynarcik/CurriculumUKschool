// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  inStudentArea,
  isActivePath,
  mainNavItems,
  studentNavItems,
} from "./navigation";

describe("isActivePath", () => {
  it.each([
    ["/", "/", true],
    ["/", "/student", false],
    ["/student", "/student", true],
    ["/student", "/student/maths", true],
    ["/student", "/students", false],
    ["/parent", "/student", false],
    ["/student/learn", "/student/learn/mathematics", true],
  ])("item %s at path %s is active: %s", (href, pathname, expected) => {
    expect(
      isActivePath(
        mainNavItems.find((item) => item.href === href) ?? { href, label: "" },
        pathname,
      ),
    ).toBe(expected);
  });
});

describe("the student menu", () => {
  it("marks one entry at a time", () => {
    const current = (pathname: string) =>
      studentNavItems
        .filter((item) => isActivePath(item, pathname))
        .map((item) => item.label);
    expect(current("/student")).toEqual(["Home"]);
    expect(current("/student/learn/mathematics")).toEqual(["Learn"]);
    expect(current("/student/progress")).toEqual(["Progress"]);
    expect(current("/student/me")).toEqual(["Me"]);
  });

  it("shows only to a signed-in student", () => {
    expect(inStudentArea("/student")).toBe(true);
    expect(inStudentArea("/student/learn")).toBe(true);
    expect(inStudentArea("/student/sign-in")).toBe(false);
    expect(inStudentArea("/students")).toBe(false);
    expect(inStudentArea("/parent")).toBe(false);
  });
});
