"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { GraphFigure } from "@/components/curriculum/graph-figure";

import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";
import {
  invalidAnswerMessages,
  type StudentResponse,
} from "@/modules/assessment/marking";
import type {
  PracticeQuestion,
  SupportLevel,
} from "@/modules/assessment/practice";

type Feedback =
  | { kind: "correct"; explanation: string; support: SupportLevel }
  | { kind: "incorrect" }
  | { kind: "invalid"; message: string }
  | { kind: "error"; message: string };

const invalidMessages: Record<string, string> = invalidAnswerMessages;

const supportLabels: Record<SupportLevel, string> = {
  independent: "on your own",
  with_hints: "with hints",
  after_worked_example: "after seeing how",
};

/** Why practice refused, in words for the student. */
const refusals: Record<string, string> = {
  assessment_in_progress:
    "This question is in your timed check. Finish the check first, then practise it here.",
  rate_limited:
    "That was a lot of answers in a short time. Take a break and try again later.",
};

function failure(caught: unknown): Feedback {
  const message =
    caught instanceof SessionRequestError ? refusals[caught.code] : undefined;
  return {
    kind: "error",
    message: message ?? "Something went wrong. Please try again.",
  };
}

/** Why the AI tutor could not answer, in words for the student. */
const aiRefusals: Record<string, string> = {
  ai_daily_limit:
    "You have used all your AI tutor questions for today. Try “Show me how”.",
  ai_tutor_off: "The AI tutor is turned off. Try “Show me how”.",
  ai_not_agreed:
    "Say yes to the AI tutor on your dashboard first, or try “Show me how”.",
  ai_unavailable: "The AI tutor is not available. Try “Show me how”.",
  assessment_in_progress:
    "The AI tutor is not available while a timed check is running.",
  rate_limited: "Too many questions in a short time. Please wait a little.",
};

/**
 * One question at a time: answer, hints, feedback, then the next.
 * With `aiTutor`, a wrong answer can be explained by the AI tutor
 * (ADR-019); that counts like "Show me how".
 */
export function PracticeSession({
  questions,
  finishHref,
  finishLabel,
  aiTutor = false,
}: {
  questions: readonly PracticeQuestion[];
  finishHref: string;
  finishLabel: string;
  aiTutor?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [hints, setHints] = useState<string[]>([]);
  const [solution, setSolution] = useState<{
    answer: string;
    explanation: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [lastWrong, setLastWrong] = useState<StudentResponse | null>(null);
  const [aiHelp, setAiHelp] = useState<{
    why: string;
    tip: string;
    remaining: number;
  } | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<SupportLevel[]>([]);

  // Buttons disappear as the student moves on. Focus goes to what replaced
  // them, or a keyboard user would start again from the top of the page.
  // Next.js can keep an earlier page hidden, so fixed IDs could clash.
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const aiAnswer = useRef<HTMLElement>(null);
  const hintList = useRef<HTMLElement>(null);
  const answerShown = useRef<HTMLElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const isSolved = feedback?.kind === "correct";
  const allHintsShown =
    hints.length > 0 && hints.length === questions[index]?.hintCount;
  useEffect(() => {
    if (index > 0) heading.current?.focus();
  }, [index]);
  useEffect(() => {
    if (allHintsShown) hintList.current?.focus();
  }, [allHintsShown]);
  useEffect(() => {
    if (solution) (aiAnswer.current ?? answerShown.current)?.focus();
  }, [solution]);
  useEffect(() => {
    if (isSolved) outcome.current?.focus();
  }, [isSolved]);

  const question = questions[index];
  if (!question) {
    const independent = results.filter((r) => r === "independent").length;
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-3">
        <h2
          id={headingId}
          ref={heading}
          tabIndex={-1}
          className="text-2xl font-bold"
        >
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

  const solved = isSolved;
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
        setLastWrong(response as StudentResponse);
      } else {
        setFeedback({
          kind: "invalid",
          message: invalidMessages[result.reason ?? ""] ?? "Check your answer.",
        });
      }
    } catch (caught) {
      setFeedback(failure(caught));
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
    } catch (caught) {
      setFeedback(failure(caught));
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
    } catch (caught) {
      setFeedback(failure(caught));
    } finally {
      setBusy(false);
    }
  }

  async function explainWrong() {
    if (!lastWrong) return;
    setBusy(true);
    setAiNotice(null);
    try {
      const result = (await sendJson(`${endpoint}/why-wrong`, {
        response: lastWrong,
      })) as {
        answer: string;
        explanation: string;
        ai: { why: string; tip: string } | null;
        remaining: number;
      };
      setSolution({ answer: result.answer, explanation: result.explanation });
      if (result.ai) {
        setAiHelp({ ...result.ai, remaining: result.remaining });
      } else {
        setAiNotice(
          "The AI tutor could not help this time, so here is how to solve it.",
        );
      }
      setFeedback(null);
    } catch (caught) {
      const text =
        caught instanceof SessionRequestError
          ? aiRefusals[caught.code]
          : undefined;
      if (text) setAiNotice(text);
      else setFeedback(failure(caught));
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setLastWrong(null);
    setAiHelp(null);
    setAiNotice(null);
    setIndex((value) => value + 1);
    setHints([]);
    setSolution(null);
    setFeedback(null);
  }

  const fieldId = `${headingId}-${question.id}`;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-lg border border-slate-300 p-4"
    >
      <p className="text-slate-700">
        Question {index + 1} of {questions.length}
        {question.review
          ? " · Review: you answered this on your own before"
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
            <BusyButton
              type="submit"
              busy={busy}
              className="min-h-11 rounded-lg bg-indigo-700 px-4 font-semibold text-white aria-disabled:opacity-60"
            >
              Check answer
            </BusyButton>
            {hints.length < question.hintCount && solution === null ? (
              <BusyButton
                type="button"
                onClick={showHint}
                busy={busy}
                className="min-h-11 rounded-lg border border-slate-400 px-4 font-semibold aria-disabled:opacity-60"
              >
                {hints.length === 0 ? "Show a hint" : "Another hint"}
              </BusyButton>
            ) : null}
            {aiTutor &&
            feedback?.kind === "incorrect" &&
            lastWrong &&
            solution === null ? (
              <BusyButton
                type="button"
                onClick={explainWrong}
                busy={busy}
                className="min-h-11 rounded-lg border border-violet-700 px-4 font-semibold text-violet-900 aria-disabled:opacity-60"
              >
                Why is my answer wrong?
              </BusyButton>
            ) : null}
            {solution === null ? (
              <BusyButton
                type="button"
                onClick={showHowTo}
                busy={busy}
                className="min-h-11 rounded-lg border border-slate-400 px-4 font-semibold aria-disabled:opacity-60"
              >
                Show me how
              </BusyButton>
            ) : null}
          </div>
        ) : null}
      </form>

      <div aria-live="polite">
        {hints.length > 0 && solution === null ? (
          <section
            ref={hintList}
            tabIndex={-1}
            aria-label="Hints"
            className="rounded-md bg-amber-50 p-3"
          >
            <ol className="flex list-decimal flex-col gap-1 pl-6">
              {hints.map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>

      {aiHelp ? (
        <section
          ref={aiAnswer}
          tabIndex={-1}
          aria-label="Why your answer is wrong"
          className="flex flex-col gap-2 rounded-md bg-violet-50 p-3"
        >
          <p>{aiHelp.why}</p>
          {aiHelp.tip ? (
            <p>
              <span className="font-semibold">Tip:</span> {aiHelp.tip}
            </p>
          ) : null}
          <p className="text-sm text-slate-700">
            From the AI tutor, which can make mistakes: the worked solution
            below is the one to trust. {aiHelp.remaining} AI{" "}
            {aiHelp.remaining === 1 ? "question" : "questions"} left today.
          </p>
        </section>
      ) : null}

      {aiNotice ? (
        <p role="status" className="rounded-md bg-slate-100 p-3">
          {aiNotice}
        </p>
      ) : null}

      {solution ? (
        <section
          ref={answerShown}
          tabIndex={-1}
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

      <div ref={outcome} tabIndex={-1} aria-live="polite">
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
            {feedback.message}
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
