"use client";

import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { useId, useState, type FormEvent } from "react";

import { getClientAuth } from "@/infrastructure/firebase/client";
import type { PublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

import { SessionRequestError, startParentSession } from "./server-session";
import { loadPage } from "./full-page-navigation";
import { SecretField } from "./secret-field";

type Mode = "sign-in" | "create-account" | "reset";

/**
 * Said whether or not an account uses the email, so the form never
 * reveals who has an account.
 */
const resetSent =
  "If a parent account uses that email, we've sent it a link to set a new password. Check your inbox and spam folder.";

const messages: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match.",
  // Older codes, still sent by the Auth emulator and by projects without
  // email enumeration protection: the same message, so neither reveals
  // whether an account exists.
  "auth/wrong-password": "That email and password don't match.",
  "auth/user-not-found": "That email and password don't match.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/email-already-in-use":
    "An account with this email already exists. Sign in instead.",
  "auth/weak-password": "Use a password of at least 8 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes.",
  role_conflict: "This account can't be used as a parent account.",
  provider_not_allowed: "This account can't be used as a parent account.",
  auth_unavailable: "Sign-in isn't available right now.",
  rate_limited: "Too many new accounts from this device. Try again later.",
  not_invited:
    "This email address hasn't been invited to create a parent account.",
  network: "We couldn't reach the server. Check your connection.",
};

function messageFor(error: unknown): string {
  const code =
    error instanceof SessionRequestError
      ? error.code
      : typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "";
  return messages[code] ?? "Something went wrong. Please try again.";
}

export function ParentSignInForm({ config }: { config: PublicFirebaseConfig }) {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorId = useId();
  const creating = mode === "create-account";

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function onReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    if (!email) {
      setError(messages["auth/invalid-email"] ?? null);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await sendPasswordResetEmail(getClientAuth(config), email);
      setNotice(resetSent);
    } catch (caught) {
      const code =
        typeof caught === "object" && caught !== null && "code" in caught
          ? String(caught.code)
          : "";
      if (code === "auth/user-not-found") setNotice(resetSent);
      else setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "reset") {
    return (
      <form
        onSubmit={onReset}
        noValidate
        aria-describedby={error ? errorId : undefined}
        className="flex max-w-sm flex-col gap-4"
      >
        <h2 className="text-xl font-semibold">Reset your password</h2>
        <p className="text-slate-700">
          Enter the email you sign in with. We&apos;ll send a link to set a new
          password.
        </p>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            className="min-h-11 rounded-md border border-slate-400 px-3"
          />
        </label>
        {error ? (
          <p id={errorId} role="alert" className="font-medium text-red-700">
            {error}
          </p>
        ) : null}
        <p role="status" className="font-medium text-green-800">
          {notice}
        </p>
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
        >
          {busy ? "Please wait…" : "Send reset link"}
        </button>
        <button
          type="button"
          onClick={() => switchTo("sign-in")}
          className="min-h-11 self-start underline"
        >
          Back to sign in
        </button>
      </form>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (creating && password.length < 8) {
      setError(messages["auth/weak-password"] ?? null);
      return;
    }

    setBusy(true);
    setError(null);
    const auth = getClientAuth(config);
    let newUser: User | null = null;
    try {
      const { user } = creating
        ? await createUserWithEmailAndPassword(auth, email, password)
        : await signInWithEmailAndPassword(auth, email, password);
      if (creating) newUser = user;
      await startParentSession(user, creating);
      loadPage("/parent");
    } catch (caught) {
      setError(messageFor(caught));
      // Don't leave behind an account that can never be used.
      if (
        newUser &&
        caught instanceof SessionRequestError &&
        caught.code === "not_invited"
      ) {
        await deleteUser(newUser).catch(() => undefined);
      }
      await signOut(auth).catch(() => undefined);
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-describedby={error ? errorId : undefined}
      className="flex max-w-sm flex-col gap-4"
    >
      <h2 className="text-xl font-semibold">
        {creating ? "Create a parent account" : "Sign in"}
      </h2>

      <label className="flex flex-col gap-1">
        <span className="font-medium">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="min-h-11 rounded-md border border-slate-400 px-3"
        />
      </label>

      <SecretField
        label="Password"
        kind="password"
        name="password"
        autoComplete={creating ? "new-password" : "current-password"}
        minLength={creating ? 8 : undefined}
        required
      />

      {error ? (
        <p id={errorId} role="alert" className="font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="min-h-11 rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
      >
        {busy ? "Please wait…" : creating ? "Create account" : "Sign in"}
      </button>

      {creating ? null : (
        <button
          type="button"
          onClick={() => switchTo("reset")}
          className="min-h-11 self-start underline"
        >
          Forgot your password?
        </button>
      )}

      <button
        type="button"
        onClick={() => switchTo(creating ? "sign-in" : "create-account")}
        className="min-h-11 self-start underline"
      >
        {creating
          ? "Already have an account? Sign in"
          : "New here? Create a parent account"}
      </button>
    </form>
  );
}
