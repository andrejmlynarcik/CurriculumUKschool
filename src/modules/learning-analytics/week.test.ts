// @vitest-environment node
import { describe, expect, it } from "vitest";

import { weekStrip } from "./week";

const strip = (now: string, practised: string[] = [], tests: string[] = []) =>
  weekStrip(new Date(now), new Set(practised), new Set(tests));

describe("weekStrip", () => {
  it.each([
    ["a Monday", "2026-12-21T09:00:00Z"],
    ["a Thursday", "2026-12-24T09:00:00Z"],
    ["a Sunday", "2026-12-27T09:00:00Z"],
  ])("runs from Monday to Sunday on %s", (_, now) => {
    const days = strip(now);
    expect(days.map((day) => day.date.slice(-2))).toEqual([
      "21",
      "22",
      "23",
      "24",
      "25",
      "26",
      "27",
    ]);
    expect(days.filter((day) => day.today)).toEqual([
      expect.objectContaining({ date: now.slice(0, 10) }),
    ]);
  });

  it("marks practice and tests on their own days", () => {
    const days = strip(
      "2026-12-24T09:00:00Z",
      ["2026-12-14", "2026-12-22"],
      ["2026-12-25"],
    );
    expect(days.filter((d) => d.practised).map((d) => d.date)).toEqual([
      "2026-12-22",
    ]);
    expect(days.filter((d) => d.test).map((d) => d.date)).toEqual([
      "2026-12-25",
    ]);
  });

  it("uses the London day, and crosses a year", () => {
    // 23:30 UTC on Sunday 27 June is already Monday in London.
    expect(strip("2027-06-27T23:30:00Z")[0]).toMatchObject({
      date: "2027-06-28",
      today: true,
    });
    expect(strip("2026-12-31T12:00:00Z").at(-1)?.date).toBe("2027-01-03");
  });
});
