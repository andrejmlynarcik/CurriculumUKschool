"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { StartAssessmentButton } from "@/components/assessment/start-assessment-button";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";
import { readinessLabels } from "@/components/progress/exam-readiness-list";
import {
  daysLeftText,
  type ExamView,
} from "@/modules/exam-preparation/exam-overview";
import {
  assessmentRules,
  type ExtraTimePercent,
} from "@/modules/exam-preparation/assessments";
import { examRules } from "@/modules/exam-preparation/exams";
import { examTitle } from "@/modules/exam-preparation/revision-insights";

export interface SubjectChoice {
  id: string;
  name: string;
  topics: { id: string; name: string }[];
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const longDate = (day: string) =>
  dateFormat.format(new Date(`${day}T12:00:00Z`));

function failureText(caught: unknown): string {
  if (caught instanceof SessionRequestError) {
    if (caught.serverMessage) return caught.serverMessage;
    if (caught.code === "rate_limited") {
      return "Too many changes in a short time. Please wait and try again.";
    }
    if (caught.code === "forbidden") {
      return "You can't change this exam.";
    }
  }
  return "Something went wrong. Please try again.";
}

/** One exam: name, date, days left and the readiness of each topic. */
function ExamItem({
  exam,
  removeUrl,
  addedByText,
  mockExam,
}: {
  exam: ExamView;
  removeUrl: string | null;
  addedByText: string | null;
  mockExam: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const title = examTitle(exam);

  async function remove() {
    if (!removeUrl) return;
    setBusy(true);
    setFailure(null);
    try {
      await sendJson(removeUrl, undefined, "DELETE");
      router.refresh();
    } catch (caught) {
      setFailure(failureText(caught));
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-slate-300 bg-white p-4 text-slate-900">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-slate-700">
          {longDate(exam.date)} ·{" "}
          <span className="font-semibold">{daysLeftText(exam.daysLeft)}</span>
        </p>
      </div>
      <p className="text-sm text-slate-600">
        {exam.subjectName}
        {addedByText ? ` · ${addedByText}` : null}
      </p>
      {exam.topics.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={`Topics in ${title}`}>
          {exam.topics.map((topic) => (
            <li
              key={topic.topicId}
              className="rounded-full border border-slate-300 px-3 py-1 text-sm"
            >
              {topic.topicName}: {readinessLabels[topic.level]}
            </li>
          ))}
        </ul>
      ) : null}
      {mockExam && exam.daysLeft >= 0 ? (
        <StartAssessmentButton
          start={{ kind: "mock_exam", examId: exam.id }}
          label={`Start a mock exam for ${title}`}
        />
      ) : null}
      {removeUrl ? (
        <BusyButton
          type="button"
          onClick={remove}
          busy={busy}
          className="min-h-11 self-start rounded-md border border-slate-400 px-4 font-semibold hover:bg-slate-100 aria-disabled:opacity-60"
        >
          Remove {title}
        </BusyButton>
      ) : null}
      {failure ? (
        <p role="alert" className="text-red-700">
          {failure}
        </p>
      ) : null}
    </li>
  );
}

/** Upcoming exams, soonest first, each with what to revise. */
export function ExamList({
  exams,
  removeBase,
  mayRemove,
  showAddedBy,
  emptyText,
  mockExams = false,
}: {
  exams: readonly ExamView[];
  /** The exams endpoint for this user; DELETE goes to `{removeBase}/{id}`. */
  removeBase: string;
  /** Which exams this user may remove (ADR-017). */
  mayRemove: "all" | "own" | "none";
  showAddedBy: boolean;
  emptyText: string;
  /** The student's own page: offer a mock exam for each upcoming exam. */
  mockExams?: boolean;
}) {
  const removeUrlFor = (exam: ExamView) =>
    mayRemove === "all" || (mayRemove === "own" && exam.addedByStudent)
      ? `${removeBase}/${encodeURIComponent(exam.id)}`
      : null;
  if (exams.length === 0) return <p>{emptyText}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {exams.map((exam) => (
        <ExamItem
          key={exam.id}
          exam={exam}
          removeUrl={removeUrlFor(exam)}
          mockExam={mockExams}
          addedByText={
            showAddedBy
              ? exam.addedBy === "student"
                ? "added by the student"
                : "added by a parent"
              : null
          }
        />
      ))}
    </ul>
  );
}

/** Add an exam: subject, topics, date and an optional short name. */
export function AddExamForm({
  url,
  subjects,
  today,
}: {
  /** POST endpoint for this user. */
  url: string;
  subjects: readonly SubjectChoice[];
  /** London date, so the date picker starts at today. */
  today: string;
}) {
  const router = useRouter();
  const id = useId();
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const subject = subjects.find((s) => s.id === subjectId);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const topicIds = data.getAll("topicIds").map(String);
    if (topicIds.length === 0) {
      setMessage({ ok: false, text: "Choose at least one topic." });
      return;
    }
    const date = String(data.get("date") ?? "");
    if (!date) {
      setMessage({ ok: false, text: "Choose the date of the exam." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await sendJson(url, {
        subjectId,
        topicIds,
        date,
        name: String(data.get("name") ?? ""),
      });
      form.reset();
      setSubjectId(subjects[0]?.id ?? "");
      setMessage({ ok: true, text: "Exam added." });
      router.refresh();
    } catch (caught) {
      setMessage({ ok: false, text: failureText(caught) });
    } finally {
      setBusy(false);
    }
  }

  if (subjects.length === 0) return null;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label="Add an exam"
      className="flex flex-col gap-4 rounded-lg border border-slate-300 bg-white p-4 text-slate-900"
    >
      <h3 className="text-lg font-semibold">Add an exam</h3>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-subject`} className="font-medium">
          Subject
        </label>
        <select
          id={`${id}-subject`}
          value={subjectId}
          onChange={(event) => setSubjectId(event.target.value)}
          className="min-h-11 rounded-md border border-slate-400 bg-white px-3"
        >
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium">Topics in the exam</legend>
        {subject?.topics.map((topic) => (
          <label key={topic.id} className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              name="topicIds"
              value={topic.id}
              className="h-5 w-5"
            />
            {topic.name}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-date`} className="font-medium">
          Date
        </label>
        <input
          id={`${id}-date`}
          type="date"
          name="date"
          min={today}
          required
          className="min-h-11 w-48 rounded-md border border-slate-400 px-3"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-name`} className="font-medium">
          Name (optional)
        </label>
        <p id={`${id}-name-hint`} className="text-sm text-slate-600">
          For example &quot;End of term test&quot;. Up to{" "}
          {examRules.nameMaxLength} characters. Please don&apos;t include names
          or other personal details.
        </p>
        <input
          id={`${id}-name`}
          name="name"
          maxLength={examRules.nameMaxLength}
          aria-describedby={`${id}-name-hint`}
          className="min-h-11 rounded-md border border-slate-400 px-3"
        />
      </div>
      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 self-start rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 aria-disabled:opacity-60"
      >
        Add exam
      </BusyButton>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={message.ok ? "text-green-800" : "text-red-700"}
        >
          {message.text}
        </p>
      ) : null}
    </form>
  );
}

/** The parent's switch: may the student add their own exams? */
export function StudentEditingSwitch({
  url,
  displayName,
  initiallyOn,
}: {
  url: string;
  displayName: string;
  initiallyOn: boolean;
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
      await sendJson(url, { studentMayEdit: next }, "PUT");
      setMessage({
        ok: true,
        text: next
          ? `${displayName} can now add their own exams.`
          : `${displayName} can no longer add or change exams.`,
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
    <div className="flex flex-col gap-1">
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
        Let {displayName} add their own exams
      </label>
      <p className="text-sm text-slate-600">
        {displayName} can then change or remove only the exams they added. You
        can still change every exam.
      </p>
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

const extraTimeLabels: Record<ExtraTimePercent, string> = {
  0: "None",
  25: "25% extra time",
  50: "50% extra time",
};

/**
 * The parent's choice of extra time on timed checks and mock exams, as
 * an access arrangement (ADR-018). Saved as soon as it changes. Extra
 * time can reveal a special educational need, so it is stored only
 * with the parent's explicit consent, and choosing None withdraws it
 * (ADR-021).
 */
export function ExtraTimeSelect({
  url,
  displayName,
  initial,
  studentAgreed,
  consentGivenOn,
}: {
  url: string;
  displayName: string;
  initial: ExtraTimePercent;
  /** Whether the student agreed to `initial` too (ADR-025). */
  studentAgreed: boolean;
  /** When consent was given, as a London date; null with no extra time. */
  consentGivenOn: string | null;
}) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState<ExtraTimePercent>(initial);
  const [consented, setConsented] = useState(initial > 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function change(next: ExtraTimePercent) {
    if (next > 0 && !consented) {
      setMessage({
        ok: false,
        text: `Tick the consent box first, then choose the extra time for ${displayName}.`,
      });
      return;
    }
    const previous = value;
    setValue(next);
    setBusy(true);
    setMessage(null);
    try {
      await sendJson(
        url,
        next > 0
          ? { extraTimePercent: next, consent: true }
          : { extraTimePercent: next },
        "PUT",
      );
      if (next === 0) setConsented(false);
      setMessage({
        ok: true,
        text:
          next === 0
            ? `${displayName} now has no extra time. The setting and your consent have been removed.`
            : `Saved: ${next}% extra time. ${displayName} is asked to agree before it is used.`,
      });
      router.refresh();
    } catch (caught) {
      setValue(previous);
      setMessage({ ok: false, text: failureText(caught) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-extra`} className="font-medium">
        Extra time for {displayName}
      </label>
      <select
        id={`${id}-extra`}
        aria-describedby={`${id}-extra-hint`}
        value={value}
        disabled={busy}
        onChange={(event) =>
          change(Number(event.target.value) as ExtraTimePercent)
        }
        className="min-h-11 self-start rounded-md border border-slate-400 bg-white px-3"
      >
        {assessmentRules.extraTimeOptions.map((option) => (
          <option key={option} value={option}>
            {extraTimeLabels[option]}
          </option>
        ))}
      </select>
      <p id={`${id}-extra-hint`} className="text-sm text-slate-600">
        For timed checks and mock exams started from now on, for example if{" "}
        {displayName} has extra time in school exams.
      </p>
      {value > 0 && value === initial ? (
        <p className="text-slate-700">
          {studentAgreed
            ? `${displayName} has agreed to use it.`
            : `${displayName} hasn't agreed yet, so it isn't in use. They can say yes on their dashboard.`}
        </p>
      ) : null}
      {value > 0 && consentGivenOn ? (
        <p className="text-sm text-slate-600">
          You gave consent on {consentGivenOn}. Choose None to withdraw it: the
          setting is then deleted.
        </p>
      ) : (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={consented}
            disabled={busy}
            onChange={(event) => setConsented(event.target.checked)}
            className="mt-1 size-5"
          />
          <span>
            I consent to Year 8 Learning Adventure storing that {displayName}{" "}
            has extra time. This may show a special educational need. It is used
            only to time {displayName}&apos;s checks and exams, is seen only by
            you and {displayName}, and I can withdraw consent at any time by
            choosing None.
          </span>
        </label>
      )}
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
