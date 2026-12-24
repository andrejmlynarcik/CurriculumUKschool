"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";
import { aiUsageRules } from "@/modules/ai-tutor/usage";

function failureText(caught: unknown): string {
  if (caught instanceof SessionRequestError) {
    if (caught.serverMessage) return caught.serverMessage;
    if (caught.code === "rate_limited") {
      return "Too many changes in a short time. Please wait and try again.";
    }
  }
  return "Something went wrong. Please try again.";
}

/** The parent's switch for the AI tutor (ADR-019). Off by default. */
export function AiTutorSwitch({
  studentId,
  displayName,
  initiallyOn,
  studentAgreed,
}: {
  studentId: string;
  displayName: string;
  initiallyOn: boolean;
  /** Whether the student has said yes too (ADR-025). */
  studentAgreed: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [on, setOn] = useState(initiallyOn);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function toggle(next: boolean) {
    // Shown at once; put back if the server refuses.
    setOn(next);
    setBusy(true);
    setMessage(null);
    try {
      await sendJson(
        `/api/v1/parent/students/${encodeURIComponent(studentId)}/ai-tutor`,
        { tutorOn: next },
        "PUT",
      );
      setMessage({
        ok: true,
        text: next
          ? `The AI tutor is on for ${displayName}.`
          : `The AI tutor is off for ${displayName}.`,
      });
      router.refresh();
    } catch (caught) {
      setOn(!next);
      setMessage({ ok: false, text: failureText(caught) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={`${id}-switch`}
        className="flex min-h-11 items-center gap-3 font-medium"
      >
        <input
          id={`${id}-switch`}
          type="checkbox"
          checked={on}
          disabled={busy}
          onChange={(event) => toggle(event.target.checked)}
          className="h-5 w-5"
        />
        Let {displayName} use the AI tutor
      </label>
      {on ? (
        <p className="text-slate-700">
          {studentAgreed
            ? `${displayName} has agreed to use it.`
            : `${displayName} hasn't agreed yet, so it isn't in use. They can say yes on their dashboard.`}
        </p>
      ) : null}
      <ul className="list-disc pl-6 text-sm text-slate-600">
        <li>
          When a practice answer is wrong, {displayName} can ask why. The
          question, its correct answer and {displayName}&apos;s answer are sent
          to a free AI service (Groq or Cloudflare). Their name and account are
          never sent, and the reply is not stored.
        </li>
        <li>
          Up to {aiUsageRules.dailyLimit} requests a day. Never in timed checks
          or mock exams.
        </li>
        <li>
          Using it counts like looking at the worked solution, so it does not
          count towards mastery.
        </li>
      </ul>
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
