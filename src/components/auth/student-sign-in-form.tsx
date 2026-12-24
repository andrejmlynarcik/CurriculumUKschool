"use client";

import { signInWithCustomToken, signOut } from "firebase/auth";
import { useId, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { getClientAuth } from "@/infrastructure/firebase/client";
import type { PublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

import {
  SessionRequestError,
  sendJson,
  startStudentSession,
} from "./server-session";
import { loadPage } from "./full-page-navigation";
import { SecretField } from "./secret-field";

function messageFor(error: unknown): string {
  if (error instanceof SessionRequestError) {
    if (error.code === "invalid_credentials") {
      return "That username and PIN don't match. Check them and try again.";
    }
    if (error.code === "locked") {
      const minutes = Math.ceil((error.retryAfterSeconds ?? 900) / 60);
      return `Too many tries. Wait ${minutes} minute${minutes === 1 ? "" : "s"}, or ask your parent to reset your PIN.`;
    }
    if (error.code === "rate_limited") {
      const minutes = Math.ceil((error.retryAfterSeconds ?? 900) / 60);
      return `Too many sign-in attempts from this device. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
    }
    if (error.code === "network") {
      return "We couldn't reach the server. Check your connection.";
    }
  }
  return "Something went wrong. Please try again.";
}

export function StudentSignInForm({
  config,
}: {
  config: PublicFirebaseConfig;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorId = useId();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const auth = getClientAuth(config);
    try {
      const result = (await sendJson("/api/v1/auth/student-sign-in", {
        username: String(form.get("username") ?? ""),
        pin: String(form.get("pin") ?? ""),
      })) as { customToken: string };
      const { user } = await signInWithCustomToken(auth, result.customToken);
      await startStudentSession(user);
      loadPage("/student");
    } catch (caught) {
      setError(messageFor(caught));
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
      <label className="flex flex-col gap-1">
        <span className="font-medium">Username</span>
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          className="min-h-11 rounded-md border border-slate-400 px-3"
        />
      </label>

      <SecretField
        label="PIN"
        kind="PIN"
        name="pin"
        inputMode="numeric"
        autoComplete="current-password"
        maxLength={6}
        required
        inputClassName="min-h-11 min-w-0 flex-1 rounded-md border border-slate-400 px-3 tracking-widest"
      />
      <p className="text-slate-700">
        Forgot your PIN? Ask your parent to set a new one from their dashboard.
      </p>

      {error ? (
        <p id={errorId} role="alert" className="font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 aria-disabled:opacity-60"
      >
        {busy ? "Please wait…" : "Sign in"}
      </BusyButton>
    </form>
  );
}
