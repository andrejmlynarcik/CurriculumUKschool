"use client";

import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { useId, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { getClientAuth } from "@/infrastructure/firebase/client";
import type { PublicFirebaseConfig } from "@/infrastructure/firebase/public-config";
import { currentTerms, type ParentAgreement } from "@/modules/identity/terms";

import { ConfirmEmailPanel } from "./confirm-email-panel";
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
  email_not_verified:
    "Your email address isn't confirmed yet. Open the link in the email, then try again.",
  terms_required:
    "To finish creating your account, please agree to the terms of use. If you already ticked the box, reload the page first.",
  responsibility_required:
    "To finish creating your account, please confirm that you have parental responsibility. If you already ticked the box, reload the page first.",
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

/** Signed in to Firebase, waiting for the email address to be confirmed. */
interface Unconfirmed {
  user: User;
  email: string;
  sent: boolean;
  agreement: ParentAgreement | undefined;
}

/** The account exists, but the parent still has a box to tick. */
const agreementCodes = ["terms_required", "responsibility_required"];

/** The sign-in is too old to start a session: enter the password again. */
const signInAgainCodes = [
  "stale_sign_in",
  "invalid_token",
  "auth/user-token-expired",
];

export function ParentSignInForm({ config }: { config: PublicFirebaseConfig }) {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorId = useId();
  // Sign-up was interrupted: the account exists but isn't registered.
  const [termsMissing, setTermsMissing] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<Unconfirmed | null>(null);
  const creating = mode === "create-account";
  const askTerms = creating || termsMissing;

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
      if (codeOf(caught) === "auth/user-not-found") setNotice(resetSent);
      else setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  async function sendConfirmation(user: User): Promise<string | null> {
    try {
      await sendEmailVerification(user);
      return null;
    } catch (caught) {
      return messageFor(caught);
    }
  }

  async function continueUnconfirmed({
    user,
    agreement,
  }: Unconfirmed): Promise<string | null> {
    try {
      // The new token says whether the address is confirmed now.
      await user.getIdToken(true);
      await startParentSession(user, false, agreement);
      loadPage("/parent");
      return null;
    } catch (caught) {
      const code = codeOf(caught);
      const again = signInAgainCodes.includes(code);
      if (!again && !agreementCodes.includes(code)) return messageFor(caught);
      await signOut(getClientAuth(config)).catch(() => undefined);
      switchTo("sign-in");
      if (again) setNotice("Please sign in again to continue.");
      else {
        setTermsMissing(true);
        setError(messageFor(caught));
      }
      setUnconfirmed(null);
      return null;
    }
  }

  if (unconfirmed) {
    return (
      <ConfirmEmailPanel
        email={unconfirmed.email}
        alreadySent={unconfirmed.sent}
        onSend={() => sendConfirmation(unconfirmed.user)}
        onContinue={() => continueUnconfirmed(unconfirmed)}
        onSignOut={async () => {
          await signOut(getClientAuth(config)).catch(() => undefined);
          setUnconfirmed(null);
          switchTo("sign-in");
        }}
      />
    );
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
        <BusyButton
          type="submit"
          busy={busy}
          className="min-h-11 rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 aria-disabled:opacity-60"
        >
          {busy ? "Please wait…" : "Send reset link"}
        </BusyButton>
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
    const agreed = form.get("terms") === "on";
    if (askTerms && !agreed) {
      setError("Please read and agree to the terms of use.");
      return;
    }
    if (askTerms && form.get("responsibility") !== "on") {
      setError("Please confirm that you have parental responsibility.");
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    const auth = getClientAuth(config);
    const agreement: ParentAgreement | undefined = askTerms
      ? { termsVersion: currentTerms.version, parentalResponsibility: true }
      : undefined;
    let newUser: User | null = null;
    let signedIn: User | null = null;
    try {
      const { user } = creating
        ? await createUserWithEmailAndPassword(auth, email, password)
        : await signInWithEmailAndPassword(auth, email, password);
      signedIn = user;
      if (creating) newUser = user;
      await startParentSession(user, creating, agreement);
      loadPage("/parent");
    } catch (caught) {
      if (signedIn && codeOf(caught) === "email_not_verified") {
        // Stay signed in to Firebase, to send the email. There is no
        // server session, so nothing in the app opens.
        const sent =
          newUser !== null && (await sendConfirmation(signedIn)) === null;
        setUnconfirmed({ user: signedIn, email, sent, agreement });
        setBusy(false);
        return;
      }
      setError(messageFor(caught));
      if (
        caught instanceof SessionRequestError &&
        agreementCodes.includes(caught.code)
      ) {
        // The account exists now: they finish by signing in.
        setMode("sign-in");
        setTermsMissing(true);
      }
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

      {askTerms ? (
        <label className="flex min-h-11 items-start gap-3">
          <input
            name="terms"
            type="checkbox"
            required
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>
            I have read and agree to the{" "}
            <a href="/terms" target="_blank" className="underline">
              terms of use (opens in a new tab)
            </a>
          </span>
        </label>
      ) : null}
      {askTerms ? (
        <label className="flex min-h-11 items-start gap-3">
          <input
            name="responsibility"
            type="checkbox"
            required
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>
            I am an adult with parental responsibility for each child I add
          </span>
        </label>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="font-medium text-red-700">
          {error}
        </p>
      ) : null}

      <p role="status" className="font-medium text-green-800">
        {notice}
      </p>

      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 aria-disabled:opacity-60"
      >
        {busy ? "Please wait…" : creating ? "Create account" : "Sign in"}
      </BusyButton>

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
