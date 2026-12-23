import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { AcceptTerms } from "./accept-terms";

describe("AcceptTerms", () => {
  beforeEach(() => router.refresh.mockClear());

  it("says when changed terms apply and records the agreement", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AcceptTerms version="2027-02-01" changedFrom="1 March 2027" />);

    expect(screen.getByText("1 March 2027")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /I agree/ }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/parent/terms",
      expect.objectContaining({
        body: JSON.stringify({ termsVersion: "2027-02-01" }),
      }),
    );
    expect(router.refresh).toHaveBeenCalled();
  });

  it("reports a failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 500 })),
    );
    render(<AcceptTerms version="2026-12-23" changedFrom={null} />);
    expect(
      screen.getByRole("heading", { name: "Terms of use" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /I agree/ }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
