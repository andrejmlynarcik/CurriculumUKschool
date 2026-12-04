import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Breadcrumbs } from "./breadcrumbs";

describe("Breadcrumbs", () => {
  it("links earlier steps and marks the current page", () => {
    render(
      <Breadcrumbs
        items={[
          { label: "Learn", href: "/student/learn" },
          { label: "Mathematics" },
        ]}
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Learn" })).toHaveAttribute(
      "href",
      "/student/learn",
    );
    expect(screen.getByText("Mathematics")).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
