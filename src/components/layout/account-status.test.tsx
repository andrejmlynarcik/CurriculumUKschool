import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountStatus } from "./account-status";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

function sessionIs(...users: unknown[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const user of users) {
    fetchMock.mockResolvedValueOnce(Response.json({ user }));
  }
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  navigation.pathname = "/";
});

describe("AccountStatus", () => {
  it("says when nobody is signed in", async () => {
    sessionIs(null);
    render(<AccountStatus />);

    expect(await screen.findByText("Not signed in")).toBeInTheDocument();
  });

  it("checks again after each page change", async () => {
    const fetchMock = sessionIs(null, { role: "parent" });
    const { rerender } = render(<AccountStatus />);
    expect(await screen.findByText("Not signed in")).toBeInTheDocument();

    navigation.pathname = "/privacy";
    rerender(<AccountStatus />);

    expect(
      await screen.findByText("Signed in as a parent"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My dashboard" })).toHaveAttribute(
      "href",
      "/parent",
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("leaves the link to the menu inside the user's own area", async () => {
    navigation.pathname = "/student/me";
    sessionIs({ role: "student" });
    render(<AccountStatus />);
    expect(
      await screen.findByText("Signed in as a student"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("links the admin to the admin page (ADR-027)", async () => {
    sessionIs({ role: "admin" });
    render(<AccountStatus />);
    expect(
      await screen.findByText("Signed in as the admin"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My dashboard" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("shows nothing rather than a wrong answer when the check fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline")),
    );
    const { container } = render(<AccountStatus />);

    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
