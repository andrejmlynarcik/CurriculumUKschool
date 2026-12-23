import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const firebaseAuth = vi.hoisted(() => ({
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  deleteUser: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
}));

vi.mock("firebase/auth", () => firebaseAuth);
vi.mock("@/infrastructure/firebase/client", () => ({
  getClientAuth: () => ({}),
}));
const navigation = vi.hoisted(() => ({ loadPage: vi.fn() }));
vi.mock("./full-page-navigation", () => navigation);

import { currentTerms } from "@/modules/identity/terms";

import { ParentSignInForm } from "./parent-sign-in-form";

const config = { apiKey: "k", projectId: "demo-x", authDomain: "d" };

describe("ParentSignInForm", () => {
  it("has labelled email and password fields", () => {
    render(<ParentSignInForm config={config} />);

    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
  });

  it("switches to creating an account", async () => {
    render(<ParentSignInForm config={config} />);

    await userEvent.click(
      screen.getByRole("button", { name: /create a parent account/i }),
    );

    expect(
      screen.getByRole("heading", { name: "Create a parent account" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });

  it("shows a friendly error when sign-in fails", async () => {
    firebaseAuth.signInWithEmailAndPassword.mockRejectedValueOnce({
      code: "auth/invalid-credential",
    });
    render(<ParentSignInForm config={config} />);

    await userEvent.type(screen.getByLabelText("Email"), "a@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match.",
    );
    expect(firebaseAuth.signOut).toHaveBeenCalled();
  });

  it("asks for an 8-character password when creating an account", async () => {
    render(<ParentSignInForm config={config} />);
    await userEvent.click(
      screen.getByRole("button", { name: /create a parent account/i }),
    );

    await userEvent.type(screen.getByLabelText("Email"), "a@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "short");
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "at least 8 characters",
    );
    expect(firebaseAuth.createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it("removes a new account whose email wasn't invited", async () => {
    const user = { getIdToken: vi.fn(async () => "token") };
    firebaseAuth.createUserWithEmailAndPassword.mockResolvedValueOnce({ user });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "not_invited" }), {
            status: 403,
          }),
      ),
    );
    render(<ParentSignInForm config={config} />);
    await userEvent.click(
      screen.getByRole("button", { name: /create a parent account/i }),
    );

    await userEvent.type(screen.getByLabelText("Email"), "a@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "long-password");
    await userEvent.click(screen.getByRole("checkbox", { name: /terms/ }));
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "hasn't been invited",
    );
    expect(firebaseAuth.deleteUser).toHaveBeenCalledWith(user);
    expect(firebaseAuth.signOut).toHaveBeenCalled();
  });

  it("creates no account until the parent agrees to the terms", async () => {
    firebaseAuth.createUserWithEmailAndPassword.mockClear();
    render(<ParentSignInForm config={config} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: /create a parent account/i }),
    );
    expect(screen.getByRole("checkbox", { name: /terms/ })).not.toBeChecked();
    expect(screen.getByRole("link", { name: /terms of use/ })).toHaveAttribute(
      "href",
      "/terms",
    );

    await userEvent.type(screen.getByLabelText("Email"), "a@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "long-password");
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "agree to the terms of use",
    );
    expect(firebaseAuth.createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it("lets a parent whose sign-up was interrupted agree and finish", async () => {
    const user = { getIdToken: vi.fn(async () => "token") };
    firebaseAuth.signInWithEmailAndPassword.mockResolvedValue({ user });
    const reply = (status: number, body: object) =>
      new Response(JSON.stringify(body), { status });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(403, { error: "no_role" }))
      .mockResolvedValueOnce(reply(400, { error: "terms_required" }))
      .mockResolvedValueOnce(reply(403, { error: "no_role" }))
      .mockResolvedValue(reply(200, {}));
    vi.stubGlobal("fetch", fetchMock);
    render(<ParentSignInForm config={config} />);
    await userEvent.type(screen.getByLabelText("Email"), "a@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "long-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await userEvent.click(
      await screen.findByRole("checkbox", { name: /terms/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await vi.waitFor(() =>
      expect(navigation.loadPage).toHaveBeenCalledWith("/parent"),
    );
    expect(fetchMock.mock.calls[3]?.[1]).toMatchObject({
      body: JSON.stringify({
        idToken: "token",
        termsVersion: currentTerms.version,
      }),
    });
  });

  it("sends a reset link without saying whether the account exists", async () => {
    render(<ParentSignInForm config={config} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Forgot your password?" }),
    );
    expect(
      screen.getByRole("heading", { name: "Reset your password" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).toBeNull();

    await userEvent.type(screen.getByLabelText("Email"), "a@example.test");
    await userEvent.click(
      screen.getByRole("button", { name: "Send reset link" }),
    );
    expect(firebaseAuth.sendPasswordResetEmail).toHaveBeenCalledWith(
      {},
      "a@example.test",
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      /If a parent account uses that email, we've sent it a link/,
    );

    // An unknown email gets the same answer.
    firebaseAuth.sendPasswordResetEmail.mockRejectedValueOnce({
      code: "auth/user-not-found",
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Send reset link" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      /If a parent account uses that email/,
    );
    expect(screen.queryByRole("alert")).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: "Back to sign in" }),
    );
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("asks for an email before sending a reset link", async () => {
    render(<ParentSignInForm config={config} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Forgot your password?" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send reset link" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a valid email address.",
    );
  });

  it("can show the password", async () => {
    render(<ParentSignInForm config={config} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Show password" }),
    );
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });
});
