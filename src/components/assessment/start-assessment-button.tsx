"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";

/** Starts a timed topic check (ADR-018) and opens it. */
export function StartAssessmentButton({
  subjectId,
  topicId,
}: {
  subjectId: string;
  topicId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setFailed(null);
    try {
      const { assessment } = (await sendJson("/api/v1/student/assessments", {
        kind: "topic_check",
        subjectId,
        topicId,
      })) as { assessment: { id: string } };
      router.push(`/student/assessments/${encodeURIComponent(assessment.id)}`);
    } catch (caught) {
      setFailed(
        caught instanceof SessionRequestError && caught.code === "rate_limited"
          ? "You have started a lot of checks. Try again later."
          : "The check could not start. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy}
        className="min-h-11 w-fit rounded-lg bg-indigo-700 px-4 font-semibold text-white disabled:opacity-60"
      >
        Start a timed check
      </button>
      {failed ? (
        <p role="alert" className="text-red-800">
          {failed}
        </p>
      ) : null}
    </div>
  );
}
