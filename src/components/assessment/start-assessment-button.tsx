"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";

/** What to start: a topic check, or a mock exam for one exam. */
export type AssessmentStart =
  | { kind: "topic_check"; subjectId: string; topicId: string }
  | { kind: "mock_exam"; examId: string };

/** Starts a timed check or mock exam (ADR-018) and opens it. */
export function StartAssessmentButton({
  start: what,
  label,
}: {
  start: AssessmentStart;
  label: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setFailed(null);
    try {
      const { assessment } = (await sendJson(
        "/api/v1/student/assessments",
        what,
      )) as { assessment: { id: string } };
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
      <BusyButton
        type="button"
        onClick={() => void start()}
        busy={busy}
        className="min-h-11 w-fit rounded-lg bg-indigo-700 px-4 font-semibold text-white aria-disabled:opacity-60"
      >
        {label}
      </BusyButton>
      {failed ? (
        <p role="alert" className="text-red-800">
          {failed}
        </p>
      ) : null}
    </div>
  );
}
