import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SiteHeader } from "./site-header";
import { SkipLink } from "./skip-link";

const navigation = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

// A server component that reads the session; covered by the e2e tests.
vi.mock("./account-status", () => ({ AccountStatus: () => null }));

describe("SiteHeader", () => {
  beforeEach(() => {
    navigation.pathname = "/";
  });

  it("offers a labelled main navigation with every area", () => {
    render(<SiteHeader />);

    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Home", "/"],
      ["Student area", "/student"],
      ["Parent area", "/parent"],
    ]);
  });

  it("marks only the current section with aria-current", () => {
    navigation.pathname = "/student/learn/mathematics";
    render(<SiteHeader />);

    const nav = screen.getByRole("navigation", { name: "Main" });
    const current = within(nav)
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual(["Learn"]);
  });

  it("reaches every link with the keyboard, in order", async () => {
    const user = userEvent.setup();
    render(
      <>
        <SkipLink />
        <SiteHeader />
      </>,
    );

    const order: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      await user.tab();
      order.push(document.activeElement?.textContent ?? "");
    }

    expect(order).toEqual([
      "Skip to main content",
      "Year 8 Learning Adventure",
      "Home",
      "Student area",
      "Parent area",
    ]);
  });
});

describe("SkipLink", () => {
  it("targets the main content landmark", () => {
    render(<SkipLink />);

    expect(
      screen.getByRole("link", { name: "Skip to main content" }),
    ).toHaveAttribute("href", "#main-content");
  });
});
