"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { sendJson } from "@/components/auth/server-session";
import type {
  PracticeQuestion,
  SupportLevel,
} from "@/modules/assessment/practice";

type Feedback =
  | { kind: "correct"; explanation: string; support: SupportLevel }
  | { kind: "incorrect" }
  | { kind: "invalid"; message: string }
  | { kind: "error" };

const invalidMessages: Record<string, string> = {
  empty: "Type an answer first.",
  not_a_number: "Type a number, like 7, -3 or 2.5.",
  wrong_letter:
    "Check the letter: give the value of the letter in the question.",
  no_such_option: "Choose one of the answers.",
};

const supportLabels: Record<SupportLevel, string> = {
  independent: "on your own",
  with_hints: "with hints",
  after_worked_example: "after seeing how",
};

/** One question at a time: answer, hints, feedback, then the next. */
export function PracticeSession({
  questions,
  finishHref,
  finishLabel,
}: {
  questions: readonly PracticeQuestion[];
  finishHref: string;
  finishLabel: string;
}) {
  const [index, setIndex] = useState(0);
  const [hints, setHints] = useState<string[]>([]);
  const [solution, setSolution] = useState<{
    answer: string;
    explanation: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<SupportLevel[]>([]);

  const question = questions[index];
  if (!question) {
    const independent = results.filter((r) => r === "independent").length;
    return (
      <section aria-labelledby="done" className="flex flex-col gap-3">
        <h2 id="done" className="text-2xl font-bold">
          Practice complete
        </h2>
        <p className="text-lg">
          You answered {results.length} of {questions.length} questions.{" "}
          {independent} {independent === 1 ? "was" : "were"} on your own,
          without hints.
        </p>
        <Link
          href={finishHref}
          className="inline-flex min-h-11 w-fit items-center rounded-lg bg-indigo-700 px-4 font-semibold text-white"
        >
          {finishLabel}
        </Link>
      </section>
    );
  }

  const solved = feedback?.kind === "correct";
  const endpoint = `/api/v1/practice/questions/${encodeURIComponent(question.id)}`;

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question) return;
    const data = new FormData(event.currentTarget);
    const response =
      question.input.type === "choice"
        ? data.get("choice") === null
          ? null
          : { type: "choice", optionIndex: Number(data.get("choice")) }
        : { type: "text", text: String(data.get("answer") ?? "") };
    if (!response) {
      setFeedback({
        kind: "invalid",
        message: invalidMessages.no_such_option ?? "",
      });
      return;
    }
    setBusy(true);
    try {
      const result = (await sendJson(`${endpoint}/attempts`, {
        response,
      })) as {
        result: "correct" | "incorrect" | "invalid";
        reason?: string;
        explanation?: string;
        support?: SupportLevel;
      };
      if (result.result === "correct") {
        const support = result.support ?? "independent";
        setFeedback({
          kind: "correct",
          explanation: result.explanation ?? "",
          support,
        });
        setResults((previous) => [...previous, support]);
      } else if (result.result === "incorrect") {
        setFeedback({ kind: "incorrect" });
      } else {
        setFeedback({
          kind: "invalid",
          message: invalidMessages[result.reason ?? ""] ?? "Check your answer.",
        });
      }
    } catch {
      setFeedback({ kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function showHint() {
    setBusy(true);
    try {
      const { hint } = (await sendJson(`${endpoint}/hints`, {
        index: hints.length,
      })) as { hint: string };
      setHints((previous) => [...previous, hint]);
    } catch {
      setFeedback({ kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function showHowTo() {
    setBusy(true);
    try {
      setSolution(
        (await sendJson(`${endpoint}/solution`, {})) as {
          answer: string;
          explanation: string;
        },
      );
      setFeedback(null);
    } catch {
      setFeedback({ kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setIndex((value) => value + 1);
    setHints([]);
    setSolution(null);
    setFeedback(null);
  }

  const fieldId = `answer-${question.id}`;

  return (
    <section
      aria-labelledby="question"
      className="flex flex-col gap-4 rounded-lg border border-slate-300 p-4"
    >
      <p className="text-slate-700">
        Question {index + 1} of {questions.length}
        {question.review
          ? " · Review: you answered this on your own before"
          : ""}
      </p>
      <h2 id="question" className="text-xl font-semibold">
        {question.prompt}
      </h2>

      {/* key: a fresh, empty form for every question. */}
      <form
        key={question.id}
        onSubmit={check}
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
                  disabled={solved}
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
              inputMode="text"
              autoComplete="off"
              maxLength={40}
              disabled={solved}
              className="min-h-11 w-48 rounded-md border border-slate-400 px-3 font-mono text-lg"
            />
          </div>
        )}
        {!solved ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 rounded-lg bg-indigo-700 px-4 font-semibold text-white disabled:opacity-60"
            >
              Check answer
            </button>
            {hints.length < question.hintCount && solution === null ? (
              <button
                type="button"
                onClick={showHint}
                disabled={busy}
                className="min-h-11 rounded-lg border border-slate-400 px-4 font-semibold disabled:opacity-60"
              >
                {hints.length === 0 ? "Show a hint" : "Another hint"}
              </button>
            ) : null}
            {solution === null ? (
              <button
                type="button"
                onClick={showHowTo}
                disabled={busy}
                className="min-h-11 rounded-lg border border-slate-400 px-4 font-semibold disabled:opacity-60"
              >
                Show me how
              </button>
            ) : null}
          </div>
        ) : null}
      </form>

      {hints.length > 0 && solution === null ? (
        <section aria-label="Hints" className="rounded-md bg-amber-50 p-3">
          <ol className="flex list-decimal flex-col gap-1 pl-6">
            {hints.map((hint) => (
              <li key={hint}>{hint}</li>
            ))}
          </ol>
        </section>
      ) : null}

      {solution ? (
        <section
          aria-label="How to solve it"
          className="rounded-md bg-sky-50 p-3"
        >
          <p>{solution.explanation}</p>
          <p className="mt-2 font-semibold">
            Answer: <span className="font-mono">{solution.answer}</span>
          </p>
          <p className="mt-2">Now try typing the answer yourself.</p>
        </section>
      ) : null}

      <div aria-live="polite">
        {feedback?.kind === "correct" ? (
          <div className="flex flex-col gap-2 rounded-md bg-emerald-50 p-3">
            <p className="text-lg font-bold text-emerald-900">
              Correct, {supportLabels[feedback.support]}!
            </p>
            <p>{feedback.explanation}</p>
          </div>
        ) : feedback?.kind === "incorrect" ? (
          <p className="rounded-md bg-rose-50 p-3 font-semibold text-rose-900">
            Not quite. Have another go
            {question.hintCount > hints.length ? ", or ask for a hint" : ""}.
          </p>
        ) : feedback?.kind === "invalid" ? (
          <p className="rounded-md bg-slate-100 p-3 font-semibold">
            {feedback.message}
          </p>
        ) : feedback?.kind === "error" ? (
          <p
            role="alert"
            className="rounded-md bg-rose-50 p-3 font-semibold text-rose-900"
          >
            Something went wrong. Please try again.
          </p>
        ) : null}
      </div>

      {solved || solution ? (
        <button
          type="button"
          onClick={next}
          className={`min-h-11 w-fit rounded-lg px-4 font-semibold ${solved ? "bg-indigo-700 text-white" : "border border-slate-400"}`}
        >
          {index + 1 < questions.length
            ? solved
              ? "Next question"
              : "Skip to the next question"
            : solved
              ? "Finish"
              : "Skip and finish"}
        </button>
      ) : null}
    </section>
  );
}
