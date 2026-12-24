import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ParentPrivacyPage from "./page";
import StudentPrivacyPage from "./students/page";

describe("privacy notices", () => {
  it("tells parents the lawful bases, retention and their rights, marked as not in use yet", () => {
    render(<ParentPrivacyPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Privacy notice for parents",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/^Not in use yet:/);
    expect(screen.getByText(/contract with/)).toBeInTheDocument();
    // Learning, checking the parent (ADR-027) and security.
    expect(screen.getAllByText(/legitimate interests/)).toHaveLength(3);
    expect(
      screen.getByText(/To check that you are the parent/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/You or your child can object/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/does not sign in for 12 months/),
    ).toBeInTheDocument();
    expect(screen.getByText(/ico\.org\.uk/)).toBeInTheDocument();
    expect(
      screen.getByText(/confirm we have your complaint within 30 days/),
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", {
      name: "deeliter@gmail.com",
    })) {
      expect(link).toHaveAttribute("href", "mailto:deeliter@gmail.com");
    }
    expect(
      screen.getByRole("link", { name: "short notice written for students" }),
    ).toHaveAttribute("href", "/privacy/students");
  });

  it("gives students a short notice that links to the parents' one", () => {
    render(<StudentPrivacyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Your privacy" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/^Not in use yet:/);
    expect(screen.getByText(/never your name/)).toBeInTheDocument();
    expect(screen.getByText(/until you say yes/)).toBeInTheDocument();
    expect(screen.getByText(/ask us to stop/)).toBeInTheDocument();
    expect(screen.getByText(/You can ask to see it/)).toBeInTheDocument();
    expect(
      screen.getByText(/tell you we got your message within 30 days/),
    ).toBeInTheDocument();
    expect(screen.getByText(/ico\.org\.uk/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "longer notice for parents" }),
    ).toHaveAttribute("href", "/privacy");
  });
});
