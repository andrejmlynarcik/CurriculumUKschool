import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/auth", () => ({
  signInWithCustomToken: vi.fn(async () => ({
    user: { getIdToken: async () => "id-token" },
  })),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("@/infrastructure/firebase/client", () => ({
  getClientAuth: () => ({}),
}));
const navigation = vi.hoisted(() => ({ loadPage: vi.fn() }));
vi.mock("./full-page-navigation", () => navigation);

import { StudentSignInForm } from "./student-sign-in-form";

const config = { apiKey: "k", projectId: "demo-x", authDomain: "d" };

async function submit() {
  render(<StudentSignInForm config={config} />);
  await userEvent.type(screen.getByLabelText("Username"), "alex_8");
  await userEvent.type(screen.getByLabelText("PIN"), "9999");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("StudentSignInForm", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses a numeric, hidden PIN field", () => {
    render(<StudentSignInForm config={config} />);

    const pin = screen.getByLabelText("PIN");
    expect(pin).toHaveAttribute("type", "password");
    expect(pin).toHaveAttribute("inputmode", "numeric");
  });

  it("loads the dashboard as a full page once signed in", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ customToken: "token" }))
        .mockResolvedValueOnce(new Response(null, { status: 204 })),
    );

    await submit();

    await vi.waitFor(() =>
      expect(navigation.loadPage).toHaveBeenCalledWith("/student"),
    );
  });

  it("explains a wrong username or PIN without saying which", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ error: "invalid_credentials" }, { status: 401 }),
      ),
    );

    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That username and PIN don't match.",
    );
  });

  it("tells a locked-out student how long to wait", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "locked" }), {
            status: 429,
            headers: { "retry-after": "900" },
          }),
      ),
    );

    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many tries. Wait 15 minutes, or ask your parent to reset your PIN.",
    );
  });

  it("explains when this device has made too many attempts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "rate_limited" }), {
            status: 429,
            headers: { "retry-after": "60" },
          }),
      ),
    );

    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many sign-in attempts from this device. Try again in 1 minute.",
    );
  });

  it("can show the PIN and says who resets a forgotten one", async () => {
    render(<StudentSignInForm config={config} />);
    await userEvent.click(screen.getByRole("button", { name: "Show PIN" }));
    expect(screen.getByLabelText("PIN")).toHaveAttribute("type", "text");
    expect(
      screen.getByText(/Forgot your PIN\? Ask your parent/),
    ).toBeInTheDocument();
  });
});
