import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ParentTermsPage from "./page";
import StudentTermsPage from "./students/page";

describe("terms of use", () => {
  it("gives parents the terms in closed sections, with contact and governing law", () => {
    const { container } = render(<ParentTermsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Terms of use for parents",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/^Not in use yet:/);
    const sections = container.querySelectorAll("details");
    expect(sections.length).toBe(10);
    for (const section of sections) expect(section).not.toHaveAttribute("open");
    expect(
      screen.getByRole("link", { name: "deeliter@gmail.com" }),
    ).toHaveAttribute("href", "mailto:deeliter@gmail.com");
    expect(screen.getByText(/England and Wales/)).toBeInTheDocument();
    expect(
      screen.getByText(/Scotland or Northern Ireland/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Postal address:/)).toBeInTheDocument();
    expect(screen.getByText(/Draft: not reviewed yet/)).toBeInTheDocument();
    expect(screen.getAllByText(/at least 30 days before/)).toHaveLength(2);
    expect(screen.getByText(/apply from 23 December 2026/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "short version for students" }),
    ).toHaveAttribute("href", "/terms/students");
  });

  it("gives students short rules that link to the parents' terms", () => {
    render(<StudentTermsPage />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Your account" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Keep your PIN secret/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "full terms for parents" }),
    ).toHaveAttribute("href", "/terms");
  });
});
