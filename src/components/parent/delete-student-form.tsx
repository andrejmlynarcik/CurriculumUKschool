"use client";

import { useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { loadPage } from "@/components/auth/full-page-navigation";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";

/**
 * Deletes a student's account and all their data, after the parent
 * types the student's username to confirm.
 */
export function DeleteStudentForm({
  studentId,
  username,
  displayName,
}: {
  studentId: string;
  username: string;
  displayName: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const confirmUsername = String(
      new FormData(event.currentTarget).get("confirmUsername") ?? "",
    );
    setBusy(true);
    setError(null);
    try {
      await sendJson(
        `/api/v1/parent/students/${encodeURIComponent(studentId)}`,
        { confirmUsername },
        "DELETE",
      );
      loadPage("/parent");
    } catch (caught) {
      const mismatch =
        caught instanceof SessionRequestError &&
        caught.fields?.confirmUsername !== undefined;
      setError(
        mismatch
          ? `That is not ${displayName}'s username. Nothing was deleted.`
          : "Something went wrong. Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-red-950"
    >
      <h3 className="text-lg font-semibold">
        Delete {displayName}&apos;s account
      </h3>
      <p>
        This permanently deletes {displayName}&apos;s sign-in, PIN and all their
        practice progress. It cannot be undone.
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">
          Type the username <strong>{username}</strong> to confirm
        </span>
        <input
          name="confirmUsername"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          className="min-h-11 w-64 rounded-md border border-slate-500 bg-white px-3 text-slate-900"
        />
      </label>
      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 self-start rounded-md bg-red-700 px-4 font-semibold text-white hover:bg-red-800 aria-disabled:opacity-60"
      >
        {busy ? "Deleting…" : "Delete account"}
      </BusyButton>
      {error ? (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      ) : null}
    </form>
  );
}
