"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { mainContentId } from "@/components/layout/skip-link";
import { GraphFigure } from "@/components/curriculum/graph-figure";

import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";
import type { PracticeQuestion } from "@/modules/assessment/practice";

type Status =
  | { kind: "saved" }
  | { kind: "invalid"; message: string }
  | { kind: "error" }
  | null;

/** "12:05" from milliseconds, never below 0:00. */
export function clockText(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Spoken once each, so a screen reader is not interrupted every second. */
const announceAt = [5, 1];

/**
 * A timed assessment (ADR-018): one question at a time, answers saved
 * to the server as they are given, results only at the end. The server
 * owns the clock; the timer here only shows its end time. No hints and
 * no worked solutions.
 */
export function AssessmentSession({
  assessmentId,
  questions,
  answered: initiallyAnswered,
  endsAt,
}: {
  assessmentId: string;
  questions: readonly PracticeQuestion[];
  answered: readonly string[];
  endsAt: string;
}) {
  const router = useRouter();
  const end = Date.parse(endsAt);
  const [now, setNow] = useState(() => Date.now());
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      questions.findIndex((q) => !initiallyAnswered.includes(q.id)),
    ),
  );
  const [answered, setAnswered] = useState(() => new Set(initiallyAnswered));
  // What the student typed or chose, kept while the page is open only.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const announced = useRef(new Set<number>());
  const finishing = useRef(false);

  // As in practice: when a button is replaced, focus moves to what
  // replaced it, not to the top of the page.
  // Next.js can keep an earlier page hidden, so fixed IDs could clash.
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const finishPrompt = useRef<HTMLParagraphElement>(null);
  const finishButton = useRef<HTMLButtonElement>(null);
  const moveFocusTo = useRef<"question" | "prompt" | "finish" | null>(null);
  useEffect(() => {
    const target = {
      question: heading,
      prompt: finishPrompt,
      finish: finishButton,
    };
    if (moveFocusTo.current) target[moveFocusTo.current].current?.focus();
    moveFocusTo.current = null;
  }, [index, confirming]);
  useEffect(
    () => () => {
      // The results replace this page's content.
      if (finishing.current) document.getElementById(mainContentId)?.focus();
    },
    [],
  );

  const base = `/api/v1/student/assessments/${encodeURIComponent(assessmentId)}`;
  const remaining = end - now;

  async function finish() {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    try {
      await sendJson(`${base}/finish`, {});
    } catch {
      // The results page finishes an assessment whose time is up anyway.
    }
    router.refresh();
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    for (const minutes of announceAt) {
      if (
        remaining <= minutes * 60_000 &&
        remaining > 0 &&
        !announced.current.has(minutes)
      ) {
        announced.current.add(minutes);
        setAnnouncement(
          `${minutes} ${minutes === 1 ? "minute" : "minutes"} left.`,
        );
      }
    }
    if (remaining <= 0) void finish();
    // finish is stable enough: it only reads refs and props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  const question = questions[index];
  if (!question) return null;
  const fieldId = `${headingId}-${question.id}`;
  const unanswered = questions.length - answered.size;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question) return;
    const data = new FormData(event.currentTarget);
    const choice = data.get("choice");
    const response =
      question.input.type === "choice"
        ? choice === null
          ? null
          : { type: "choice", optionIndex: Number(choice) }
        : { type: "text", text: String(data.get("answer") ?? "") };
    if (!response) {
      setStatus({ kind: "invalid", message: "Choose one of the answers." });
      return;
    }
    setBusy(true);
    try {
      await sendJson(
        `${base}/answers/${encodeURIComponent(question.id)}`,
        { response },
        "PUT",
      );
      setAnswered((previous) => new Set(previous).add(question.id));
      setStatus({ kind: "saved" });
    } catch (caught) {
      if (caught instanceof SessionRequestError && caught.code === "time_up") {
        await finish();
        return;
      }
      setStatus(
        caught instanceof SessionRequestError &&
          caught.code === "invalid_answer"
          ? {
              kind: "invalid",
              message: caught.serverMessage ?? "Check your answer.",
            }
          : { kind: "error" },
      );
    } finally {
      setBusy(false);
    }
  }

  function go(to: number) {
    if (to !== index) moveFocusTo.current = "question";
    setIndex(to);
    setStatus(null);
    setConfirming(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white p-3">
        <p>
          Time left:{" "}
          <span role="timer" className="font-mono text-xl font-bold">
            {clockText(remaining)}
          </span>
        </p>
        <p className="text-slate-700">
          {answered.size} of {questions.length} answered
        </p>
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>

      <nav aria-label="Questions">
        <ol className="flex flex-wrap gap-2">
          {questions.map((q, i) => (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === index ? "step" : undefined}
                aria-label={`Question ${i + 1}${answered.has(q.id) ? ", answered" : ""}`}
                className={`min-h-11 min-w-11 rounded-md border px-2 font-semibold ${
                  i === index
                    ? "border-indigo-700 bg-indigo-700 text-white"
                    : answered.has(q.id)
                      ? "border-slate-400 bg-slate-200"
                      : "border-slate-400 bg-white"
                }`}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section
        aria-labelledby={headingId}
        className="flex flex-col gap-4 rounded-lg border border-slate-300 p-4"
      >
        <p className="text-slate-700">
          Question {index + 1} of {questions.length}
          {answered.has(question.id)
            ? " · Answer saved: you can change it"
            : ""}
        </p>
        <h2
          id={headingId}
          ref={heading}
          tabIndex={-1}
          className="text-xl font-semibold"
        >
          {question.prompt}
        </h2>
        {question.figure ? <GraphFigure graph={question.figure} /> : null}

        {/* key: each question keeps its own form. */}
        <form
          key={question.id}
          onSubmit={save}
          noValidate
          className="flex flex-col gap-3"
        >
          {question.input.type === "choice" ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Choose an answer</legend>
              {question.input.options.map((option, optionIndex) => (
                <label
                  key={option}
                  className="flex min-h-11 items-center gap-3 rounded-md border border-slate-300 px-3"
                >
                  <input
                    type="radio"
                    name="choice"
                    value={optionIndex}
                    defaultChecked={drafts[question.id] === String(optionIndex)}
                    onChange={() =>
                      setDrafts((d) => ({
                        ...d,
                        [question.id]: String(optionIndex),
                      }))
                    }
                    className="size-5"
                  />
                  <span className="font-mono">{option}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <div className="flex flex-col gap-1">
              <label htmlFor={fieldId} className="font-medium">
                {question.input.type === "equation"
                  ? `Your answer (${question.input.variable} = …)`
                  : "Your answer"}
              </label>
              <input
                id={fieldId}
                name="answer"
                type="text"
                autoComplete="off"
                maxLength={40}
                defaultValue={drafts[question.id] ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setDrafts((d) => ({ ...d, [question.id]: value }));
                }}
                className="min-h-11 w-48 rounded-md border border-slate-400 px-3 font-mono text-lg"
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <BusyButton
              type="submit"
              busy={busy}
              className="min-h-11 rounded-lg bg-indigo-700 px-4 font-semibold text-white aria-disabled:opacity-60"
            >
              Save answer
            </BusyButton>
            {index + 1 < questions.length ? (
              <button
                type="button"
                onClick={() => go(index + 1)}
                className="min-h-11 rounded-lg border border-slate-400 px-4 font-semibold"
              >
                Next question
              </button>
            ) : null}
          </div>
          <div aria-live="polite">
            {status?.kind === "saved" ? (
              <p role="status" className="text-emerald-800">
                Answer saved.
              </p>
            ) : status?.kind === "invalid" ? (
              <p role="alert" className="text-amber-900">
                {status.message}
              </p>
            ) : status?.kind === "error" ? (
              <p role="alert" className="text-red-800">
                Something went wrong. Check your connection and try again.
              </p>
            ) : null}
          </div>
        </form>
      </section>

      <section
        aria-label="Finish"
        className="flex flex-col gap-2 rounded-lg border border-slate-300 p-4"
      >
        {confirming ? (
          <>
            <p ref={finishPrompt} tabIndex={-1}>
              {unanswered > 0
                ? `You have ${unanswered} ${unanswered === 1 ? "question" : "questions"} without an answer. `
                : ""}
              Finish now and see your results? You cannot change answers after.
            </p>
            <div className="flex flex-wrap gap-2">
              <BusyButton
                type="button"
                onClick={() => void finish()}
                busy={busy}
                className="min-h-11 rounded-lg bg-indigo-700 px-4 font-semibold text-white aria-disabled:opacity-60"
              >
                Yes, finish
              </BusyButton>
              <button
                type="button"
                onClick={() => {
                  moveFocusTo.current = "finish";
                  setConfirming(false);
                }}
                className="min-h-11 rounded-lg border border-slate-400 px-4 font-semibold"
              >
                Keep going
              </button>
            </div>
          </>
        ) : (
          <button
            ref={finishButton}
            type="button"
            onClick={() => {
              moveFocusTo.current = "prompt";
              setConfirming(true);
            }}
            className="min-h-11 w-fit rounded-lg border border-slate-400 px-4 font-semibold"
          >
            Finish
          </button>
        )}
      </section>
    </div>
  );
}
