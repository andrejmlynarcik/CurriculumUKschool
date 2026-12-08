import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AchievementsPanel } from "./achievements-panel";

describe("AchievementsPanel", () => {
  it("shows XP, the streak and which badges are earned", () => {
    render(
      <AchievementsPanel
        achievements={{
          xp: 35,
          currentStreak: 1,
          earned: new Set(["first_steps"]),
        }}
      />,
    );

    expect(screen.getByText("35")).toBeInTheDocument();
    expect(screen.getByText("1 day")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Badges" });
    const [first, streak] = within(list).getAllByRole("listitem");
    expect(first).toHaveTextContent("★ First steps (earned)");
    expect(streak).toHaveTextContent("Three in a row (not earned yet)");
    expect(screen.getByText(/It does not change mastery/)).toBeInTheDocument();
  });
});
