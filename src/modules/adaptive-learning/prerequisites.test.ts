import { describe, expect, it } from "vitest";

import type { MasteryLevel } from "./mastery";
import { prerequisitesToReview } from "./prerequisites";

const mastery = (entries: [string, MasteryLevel][]) =>
  new Map(
    entries.map(([objectiveId, level]) => [
      objectiveId,
      { objectiveId, level, statement: `Objective ${objectiveId}` },
    ]),
  );

describe("prerequisitesToReview", () => {
  it("lists prerequisites below Confident, once each, in order", () => {
    const result = prerequisitesToReview(
      [
        { id: "ALG-006", prerequisiteIds: ["ALG-001", "ALG-004"] },
        { id: "ALG-007", prerequisiteIds: ["ALG-004", "ALG-003"] },
      ],
      mastery([
        ["ALG-001", "developing"],
        ["ALG-003", "confident"],
        ["ALG-004", "not_started"],
      ]),
    );
    expect(result.map((r) => [r.objectiveId, r.level])).toEqual([
      ["ALG-001", "developing"],
      ["ALG-004", "not_started"],
    ]);
  });

  it("is happy once a prerequisite is Confident or better", () => {
    for (const level of ["confident", "proficient", "mastered"] as const) {
      expect(
        prerequisitesToReview(
          [{ id: "ALG-004", prerequisiteIds: ["ALG-003"] }],
          mastery([["ALG-003", level]]),
        ),
      ).toEqual([]);
    }
  });

  it("skips prerequisites taught in the same lesson or not assessable", () => {
    expect(
      prerequisitesToReview(
        [
          { id: "ALG-002", prerequisiteIds: ["ALG-001"] },
          { id: "ALG-001", prerequisiteIds: [] },
          { id: "ALG-005", prerequisiteIds: ["ALG-099"] },
        ],
        mastery([["ALG-001", "beginner"]]),
      ),
    ).toEqual([]);
  });
});
