"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";
import { familyNoteMaxLength } from "@/modules/identity/families";

const url = "/api/v1/admin/families";

function messageFor(caught: unknown): string {
  if (caught instanceof SessionRequestError) {
    if (caught.serverMessage) return caught.serverMessage;
    if (caught.code === "signed_out") return "Please sign in again.";
    if (caught.code === "in_use") {
      return "This has changed since you opened the page. Please reload it.";
    }
  }
  return "Something went wrong. Please try again.";
}

const secondary =
  "min-h-11 self-start rounded-md border border-slate-500 px-4 font-semibold disabled:opacity-60";

/**
 * Records the admin's check of a family (ADR-027). Without `email` it
 * asks for one, and so invites a new family.
 */
export function FamilyCheckForm({ email }: { email?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const address = email ?? String(form.get("email") ?? "");
    setBusy(true);
    setMessage(null);
    try {
      await sendJson(
        url,
        {
          email: address,
          note: String(form.get("note") ?? ""),
          checked: form.get("checked") === "on",
        },
        "PUT",
      );
      element.reset();
      setMessage({
        ok: true,
        text: email
          ? "Saved."
          : `${address.trim()} is on the list below. Now send them the invitation.`,
      });
      router.refresh();
    } catch (caught) {
      setMessage({ ok: false, text: messageFor(caught) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex max-w-md flex-col gap-3"
    >
      {email ? null : (
        <label className="flex flex-col gap-1">
          <span className="font-medium">Parent&apos;s email</span>
          <input
            name="email"
            type="email"
            autoComplete="off"
            required
            className="min-h-11 rounded-md border border-slate-400 px-3"
          />
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-medium">How do you know them?</span>
        <input
          name="note"
          autoComplete="off"
          maxLength={familyNoteMaxLength}
          required
          className="min-h-11 rounded-md border border-slate-400 px-3"
        />
        <span className="text-sm text-slate-600">
          Keep it short, and don&apos;t write anything about the child.
        </span>
      </label>
      <label className="flex min-h-11 items-start gap-3">
        <input
          name="checked"
          type="checkbox"
          required
          className="mt-1 h-5 w-5 shrink-0"
        />
        <span>
          I checked that this person is an adult with parental responsibility
          for the child
        </span>
      </label>
      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 self-start rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 aria-disabled:opacity-60"
      >
        {busy ? "Please wait…" : email ? "Record my check" : "Invite"}
      </BusyButton>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={message.ok ? "text-green-800" : "text-red-700"}
        >
          {message.text}
        </p>
      ) : null}
    </form>
  );
}

/** Opens the admin's own email app with the invitation written. */
export function InvitationEmailButton({ email }: { email: string }) {
  return (
    <button
      type="button"
      className={secondary}
      onClick={() => {
        const body = [
          "Hello,",
          "I'd like to invite you to Year 8 Learning Adventure, a website that helps Year 8 students practise and revise.",
          `Create your parent account here, using this email address: ${window.location.origin}/parent/sign-in`,
          "You'll get an email with a link to confirm your address. After that you can add your child.",
        ].join("\n\n");
        window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Your invitation to Year 8 Learning Adventure")}&body=${encodeURIComponent(body)}`;
      }}
    >
      Write the invitation email
    </button>
  );
}

/** Withdraws an invitation, or declines and deletes a waiting account. */
export function RemoveFamilyButton({
  email,
  waiting,
}: {
  email: string;
  /** They signed up and wait for a check: removing deletes the account. */
  waiting: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (asking) question.current?.focus();
  }, [asking]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await sendJson(url, { email }, "DELETE");
      router.refresh();
    } catch (caught) {
      setError(messageFor(caught));
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <button
        type="button"
        className={secondary}
        onClick={() => setAsking(true)}
      >
        {waiting ? "Decline" : "Withdraw invitation"}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p ref={question} tabIndex={-1}>
        {waiting
          ? `Delete the account of ${email}? They haven't added a child. This cannot be undone.`
          : `Withdraw the invitation to ${email}?`}
      </p>
      <div className="flex flex-wrap gap-2">
        <BusyButton
          type="button"
          busy={busy}
          onClick={() => void remove()}
          className="min-h-11 rounded-md bg-red-700 px-4 font-semibold text-white hover:bg-red-800 aria-disabled:opacity-60"
        >
          {busy
            ? "Please wait…"
            : waiting
              ? "Yes, delete the account"
              : "Yes, withdraw"}
        </BusyButton>
        <BusyButton
          type="button"
          busy={busy}
          onClick={() => setAsking(false)}
          className={secondary}
        >
          Cancel
        </BusyButton>
      </div>
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
