"use client";

import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

import { getClientAuth } from "@/infrastructure/firebase/client";
import type { PublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

import { SessionRequestError, startParentSession } from "./server-session";

type Mode = "sign-in" | "create-account";

const messages: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match.",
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
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorId = useId();
  const creating = mode === "create-account";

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
      router.replace("/parent");
      router.refresh();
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

      <label className="flex flex-col gap-1">
        <span className="font-medium">Password</span>
        <input
          name="password"
          type="password"
          autoComplete={creating ? "new-password" : "current-password"}
          minLength={creating ? 8 : undefined}
          required
          className="min-h-11 rounded-md border border-slate-400 px-3"
        />
      </label>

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

      <button
        type="button"
        onClick={() => {
          setMode(creating ? "sign-in" : "create-account");
          setError(null);
        }}
        className="min-h-11 self-start underline"
      >
        {creating
          ? "Already have an account? Sign in"
          : "New here? Create a parent account"}
      </button>
    </form>
  );
}
