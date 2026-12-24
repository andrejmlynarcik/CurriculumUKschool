"use client";

import { useState } from "react";

import { BusyButton } from "@/components/forms/busy-button";
/**
 * Lets a parent download everything the app holds about a student, as a
 * JSON file (UK GDPR right of access).
 */
export function DownloadStudentData({
  studentId,
  displayName,
}: {
  studentId: string;
  displayName: string;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function download() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(
        `/api/v1/parent/students/${encodeURIComponent(studentId)}/export`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        },
      );
      if (!response.ok) {
        setMessage({
          ok: false,
          text:
            response.status === 429
              ? "Too many downloads in a short time. Please wait and try again."
              : "Something went wrong. Please try again.",
        });
        return;
      }
      const name =
        /filename="([^"]+)"/.exec(
          response.headers.get("content-disposition") ?? "",
        )?.[1] ?? "student-data.json";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
      setMessage({ ok: true, text: `Downloaded ${name}.` });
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
    <div className="flex flex-col gap-2">
      <h3 className="text-lg font-semibold">
        Download {displayName}&apos;s data
      </h3>
      <p className="text-sm text-slate-600">
        A file with everything this app holds about {displayName}: their
        profile, practice answers and progress, exams, timed checks and AI tutor
        settings. Their PIN is not included.
      </p>
      <BusyButton
        type="button"
        onClick={download}
        busy={busy}
        className="min-h-11 self-start rounded-md border border-slate-400 px-4 font-medium hover:bg-slate-100 aria-disabled:opacity-60"
      >
        {busy ? "Preparing…" : "Download data"}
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
