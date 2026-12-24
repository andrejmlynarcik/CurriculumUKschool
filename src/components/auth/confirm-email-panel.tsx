"use client";

import { useEffect, useId, useRef, useState } from "react";

import { BusyButton } from "@/components/forms/busy-button";
const waitSeconds = 60;

/**
 * Shown to a parent whose email address isn't confirmed yet (ADR-023).
 * The server decides whether it is; this only sends the email and asks
 * the server again.
 */
export function ConfirmEmailPanel({
  email,
  alreadySent,
  onSend,
  onContinue,
  onSignOut,
}: {
  email: string;
  /** Whether an email was just sent, after creating the account. */
  alreadySent: boolean;
  /** Returns a message if the email could not be sent. */
  onSend: () => Promise<string | null>;
  /** Returns a message if the parent can't go on yet. */
  onContinue: () => Promise<string | null>;
  onSignOut: () => Promise<void>;
}) {
  const [sent, setSent] = useState(alreadySent);
  const [wait, setWait] = useState(alreadySent ? waitSeconds : 0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorId = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  // The form was replaced: tell screen reader and keyboard users.
  useEffect(() => heading.current?.focus(), []);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    const problem = await action();
    setError(problem);
    setBusy(false);
    return problem === null;
  }

  return (
    <section className="flex max-w-sm flex-col gap-4">
      <h2
        ref={heading}
        tabIndex={-1}
        className="text-xl font-semibold focus:outline-none"
      >
        Confirm your email address
      </h2>
      <p role="status" className="text-slate-700">
        {sent ? (
          <>
            We&apos;ve sent a link to <strong>{email}</strong>. Open it, then
            come back here. Check your spam folder if you can&apos;t see it.
          </>
        ) : (
          <>
            Before you go on, we need to check that <strong>{email}</strong> is
            yours. We&apos;ll email you a link to open.
          </>
        )}
      </p>
      {error ? (
        <p id={errorId} role="alert" className="font-medium text-red-700">
          {error}
        </p>
      ) : null}
      {sent ? (
        <BusyButton
          type="button"
          busy={busy}
          onClick={() => void run(onContinue)}
          className="min-h-11 rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 aria-disabled:opacity-60"
        >
          {busy ? "Please wait…" : "I've opened the link"}
        </BusyButton>
      ) : null}
      <button
        type="button"
        disabled={busy || wait > 0}
        onClick={() =>
          void run(onSend).then((ok) => {
            if (!ok) return;
            setSent(true);
            setWait(waitSeconds);
          })
        }
        className="min-h-11 rounded-md border border-indigo-700 px-4 font-semibold text-indigo-800 disabled:opacity-60"
      >
        {!sent
          ? "Send the email"
          : wait > 0
            ? `Send again in ${wait} seconds`
            : "Send the email again"}
      </button>
      <BusyButton
        type="button"
        busy={busy}
        onClick={() => void onSignOut()}
        className="min-h-11 self-start underline"
      >
        Use a different account
      </BusyButton>
    </section>
  );
}
