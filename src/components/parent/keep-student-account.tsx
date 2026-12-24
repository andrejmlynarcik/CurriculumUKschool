"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { BusyButton } from "@/components/forms/busy-button";
/**
 * Warns a parent that a student who has not signed in for 11 months
 * will be deleted, with all their data, and lets them keep the account
 * for 12 more months (ADR-021).
 */
export function KeepStudentAccount({
  studentId,
  displayName,
  lastActiveOn,
  deleteOn,
}: {
  studentId: string;
  displayName: string;
  /** London dates, already formatted. */
  lastActiveOn: string;
  deleteOn: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function keep() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(
        `/api/v1/parent/students/${encodeURIComponent(studentId)}/keep`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        },
      );
      if (!response.ok) throw new Error(String(response.status));
      setMessage({
        ok: true,
        text: `${displayName}'s account is kept for 12 more months.`,
      });
      router.refresh();
    } catch {
      setMessage({
        ok: false,
        text: "Something went wrong. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-amber-400 bg-amber-50 p-4">
      <p>
        <strong>{displayName}</strong> has not signed in since {lastActiveOn}.
        Unless {displayName} signs in, their account and all their learning data
        will be deleted on <strong>{deleteOn}</strong>.
      </p>
      <BusyButton
        type="button"
        onClick={keep}
        busy={busy}
        className="min-h-11 self-start rounded-md bg-indigo-700 px-4 font-semibold text-white aria-disabled:opacity-60"
      >
        Keep {displayName}&apos;s account
      </BusyButton>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={message.ok ? "text-green-800" : "text-red-700"}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
