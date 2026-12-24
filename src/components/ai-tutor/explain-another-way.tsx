"use client";

import { useState } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";

const refusals: Record<string, string> = {
  ai_daily_limit: "You have used all your AI tutor questions for today.",
  ai_tutor_off: "The AI tutor is turned off.",
  ai_not_agreed: "Say yes to the AI tutor on your dashboard first.",
  ai_unavailable: "The AI tutor is not available.",
  assessment_in_progress:
    "The AI tutor is not available while a timed check is running.",
  rate_limited: "Too many questions in a short time. Please wait a little.",
};

type State =
  | { kind: "idle" }
  | { kind: "busy" }
  | {
      kind: "answer";
      explanation: string;
      example: string;
      remaining: number;
    }
  | { kind: "notice"; text: string };

/** "Explain it another way" under a lesson (ADR-019 step 3). */
export function ExplainAnotherWay({ lessonId }: { lessonId: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function ask() {
    setState({ kind: "busy" });
    try {
      const result = (await sendJson(
        `/api/v1/learn/lessons/${encodeURIComponent(lessonId)}/explain`,
        {},
      )) as {
        ai: { explanation: string; example: string } | null;
        remaining: number;
      };
      setState(
        result.ai
          ? { kind: "answer", ...result.ai, remaining: result.remaining }
          : {
              kind: "notice",
              text: "The AI tutor could not help this time. Try reading the lesson again, step by step.",
            },
      );
    } catch (caught) {
      setState({
        kind: "notice",
        text:
          (caught instanceof SessionRequestError
            ? refusals[caught.code]
            : undefined) ?? "Something went wrong. Please try again.",
      });
    }
  }

  return (
    <section
      aria-labelledby="another-way"
      className="flex flex-col items-start gap-3 rounded-lg border border-violet-200 bg-violet-50 p-4"
    >
      <h2 id="another-way" className="text-xl font-semibold">
        Still not sure?
      </h2>
      {state.kind === "answer" ? (
        <div className="flex flex-col gap-2">
          <p>{state.explanation}</p>
          {state.example ? (
            <p>
              <span className="font-semibold">Example:</span> {state.example}
            </p>
          ) : null}
          <p className="text-sm text-slate-700">
            From the AI tutor, which can make mistakes: the lesson above is the
            one to trust. {state.remaining} AI{" "}
            {state.remaining === 1 ? "question" : "questions"} left today.
          </p>
        </div>
      ) : (
        <BusyButton
          type="button"
          onClick={ask}
          busy={state.kind === "busy"}
          className="min-h-11 rounded-lg border border-violet-700 px-4 font-semibold text-violet-900 aria-disabled:opacity-60"
        >
          {state.kind === "busy"
            ? "Asking the AI tutor…"
            : "Explain it another way"}
        </BusyButton>
      )}
      {state.kind === "notice" ? <p role="status">{state.text}</p> : null}
    </section>
  );
}
