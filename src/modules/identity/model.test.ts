import { describe, expect, it } from "vitest";

import { parentStudentLinkId, username } from "./model";

describe("identity model", () => {
  it.each(["ab", "1abc", "has space", "émile", "a".repeat(21), "a-b"])(
    "rejects username %j",
    (value) => {
      expect(username.safeParse(value).success).toBe(false);
    },
  );

  it("normalises usernames to lower case without spaces", () => {
    expect(username.parse("  Maths_Fan8 ")).toBe("maths_fan8");
  });

  it("builds link IDs only from safe identifiers", () => {
    expect(parentStudentLinkId("parentA", "student-1")).toBe(
      "parentA_student-1",
    );
    expect(() => parentStudentLinkId("a_b", "c")).toThrow();
    expect(() => parentStudentLinkId("a/b", "c")).toThrow();
  });
});
