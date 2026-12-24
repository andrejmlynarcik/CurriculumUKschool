"use client";

import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useId, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { loadPage } from "@/components/auth/full-page-navigation";
import { SecretField } from "@/components/auth/secret-field";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";
import { getClientAuth } from "@/infrastructure/firebase/client";
import type { PublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

const nothingDeleted = "Nothing was deleted.";

const messages: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match.",
  // Older codes, still sent by the Auth emulator and by projects without
  // email enumeration protection: the same message, so neither reveals
  // whether an account exists.
  "auth/wrong-password": "That email and password don't match.",
  "auth/user-not-found": "That email and password don't match.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes.",
  invalid_token: "Enter the email and password of this account.",
  stale_sign_in: "That took too long. Please try again.",
  rate_limited: "Too many attempts from this device. Try again later.",
  network: "We couldn't reach the server. Check your connection.",
};

function messageFor(caught: unknown): string {
  const code =
    caught instanceof SessionRequestError
      ? caught.code
      : typeof caught === "object" && caught !== null && "code" in caught
        ? String(caught.code)
        : "";
  return `${messages[code] ?? "Something went wrong."} ${nothingDeleted}`;
}

/**
 * A parent deletes their own account and every student linked to it.
 * They enter their password again, which gives the server a fresh
 * sign-in to check (privacy review, gap 6).
 */
export function DeleteParentAccountForm({
  config,
  studentNames,
}: {
  config: PublicFirebaseConfig;
  studentNames: string[];
}) {
  const errorId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setError(null);
    const auth = getClientAuth(config);
    try {
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      await sendJson(
        "/api/v1/parent/account",
        { idToken: await user.getIdToken() },
        "DELETE",
      );
      await signOut(auth).catch(() => undefined);
      loadPage("/parent/sign-in?deleted=1");
    } catch (caught) {
      await signOut(auth).catch(() => undefined);
      setError(messageFor(caught));
      setBusy(false);
    }
  }

  const who =
    studentNames.length === 0
      ? "your account"
      : `your account and ${studentNames.length === 1 ? "the student account" : "the student accounts"} for ${studentNames.join(", ")}`;

  return (
    <form
      onSubmit={onSubmit}
      aria-labelledby={`${errorId}-heading`}
      aria-describedby={error ? errorId : undefined}
      className="flex flex-col gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-red-950"
    >
      <h3 id={`${errorId}-heading`} className="text-lg font-semibold">
        Delete your account
      </h3>
      <p className="max-w-prose">
        This permanently deletes {who}, with all their practice, progress, exams
        and results. It cannot be undone. You may want to download each
        student&apos;s data first, from their page.
      </p>
      <p className="max-w-prose">
        To confirm, enter your email and password again.
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="min-h-11 w-72 max-w-full rounded-md border border-slate-500 bg-white px-3 text-slate-900"
        />
      </label>
      <SecretField
        label="Password"
        kind="password"
        name="password"
        autoComplete="current-password"
        required
        labelClassName="text-sm font-medium"
        inputClassName="min-h-11 w-72 min-w-0 max-w-full rounded-md border border-slate-500 bg-white px-3 text-slate-900"
      />
      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 self-start rounded-md bg-red-700 px-4 font-semibold text-white hover:bg-red-800 aria-disabled:opacity-60"
      >
        {busy ? "Deleting…" : "Delete my account"}
      </BusyButton>
      {error ? (
        <p id={errorId} role="alert" className="text-red-800">
          {error}
        </p>
      ) : null}
    </form>
  );
}
