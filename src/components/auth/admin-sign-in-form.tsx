"use client";

import {
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { useId, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { getClientAuth } from "@/infrastructure/firebase/client";
import type { PublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

import { ConfirmEmailPanel } from "./confirm-email-panel";
import { loadPage } from "./full-page-navigation";
import { SecretField } from "./secret-field";
import { startAdminSession } from "./server-session";

const noMatch = "That email and password don't match.";

const messages: Record<string, string> = {
  "auth/invalid-credential": noMatch,
  "auth/wrong-password": noMatch,
  "auth/user-not-found": noMatch,
  "auth/invalid-email": "Enter a valid email address.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes.",
  not_admin: "This account isn't the admin account.",
  role_conflict:
    "This is a parent account. The admin account needs a different email address.",
  provider_not_allowed: "This account can't be used as the admin account.",
  email_not_verified:
    "Your email address isn't confirmed yet. Open the link in the email, then try again.",
  stale_sign_in: "That took too long. Please sign in again.",
  rate_limited: "Too many attempts. Try again later.",
  auth_unavailable: "Sign-in isn't available right now.",
  network: "We couldn't reach the server. Check your connection.",
};

function codeOf(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
}

function messageFor(error: unknown): string {
  return messages[codeOf(error)] ?? "Something went wrong. Please try again.";
}

/** Sign-in for the one admin account (ADR-027). It can't create one. */
export function AdminSignInForm({ config }: { config: PublicFirebaseConfig }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<User | null>(null);
  const errorId = useId();

  async function leave() {
    await signOut(getClientAuth(config)).catch(() => undefined);
    setUnconfirmed(null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const auth = getClientAuth(config);
    try {
      const { user } = await signInWithEmailAndPassword(
        auth,
        String(form.get("email") ?? "").trim(),
        String(form.get("password") ?? ""),
      );
      try {
        await startAdminSession(user);
      } catch (caught) {
        if (codeOf(caught) !== "email_not_verified") throw caught;
        setUnconfirmed(user);
        return;
      }
      loadPage("/admin");
    } catch (caught) {
      setError(messageFor(caught));
      await signOut(auth).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  if (unconfirmed) {
    return (
      <ConfirmEmailPanel
        email={unconfirmed.email ?? "your address"}
        alreadySent={false}
        onSend={async () => {
          try {
            await sendEmailVerification(unconfirmed);
            return null;
          } catch (caught) {
            return messageFor(caught);
          }
        }}
        onContinue={async () => {
          try {
            // The new token says whether the address is confirmed now.
            await unconfirmed.getIdToken(true);
            await startAdminSession(unconfirmed);
            loadPage("/admin");
            return null;
          } catch (caught) {
            return messageFor(caught);
          }
        }}
        onSignOut={leave}
      />
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-describedby={error ? errorId : undefined}
      className="flex max-w-sm flex-col gap-4"
    >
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
        autoComplete="current-password"
        required
      />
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
