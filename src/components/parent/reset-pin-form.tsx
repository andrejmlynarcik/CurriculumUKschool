"use client";

import { useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { SecretField } from "@/components/auth/secret-field";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";

export function ResetPinForm({
  studentId,
  displayName,
}: {
  studentId: string;
  displayName: string;
}) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const pin = String(new FormData(formElement).get("pin") ?? "");
    setBusy(true);
    setMessage(null);
    try {
      await sendJson(
        `/api/v1/parent/students/${encodeURIComponent(studentId)}/pin`,
        { pin },
        "PUT",
      );
      formElement.reset();
      setMessage({
        ok: true,
        text: `New PIN set. ${displayName} has been signed out everywhere.`,
      });
    } catch (caught) {
      const pinError =
        caught instanceof SessionRequestError ? caught.fields?.pin : undefined;
      setMessage({
        ok: false,
        text: pinError
          ? `PIN ${pinError}.`
          : "Something went wrong. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-wrap items-end gap-2"
    >
      <SecretField
        label={`New PIN for ${displayName}`}
        kind="PIN"
        labelClassName="text-sm font-medium"
        name="pin"
        inputMode="numeric"
        autoComplete="new-password"
        maxLength={6}
        required
        inputClassName="min-h-11 w-32 rounded-md border border-slate-400 px-3"
      />
      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 rounded-md border border-slate-400 px-4 font-semibold hover:bg-slate-100 aria-disabled:opacity-60"
      >
        Reset PIN
      </BusyButton>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={`w-full ${message.ok ? "text-green-800" : "text-red-700"}`}
        >
          {message.text}
        </p>
      ) : null}
    </form>
  );
}
