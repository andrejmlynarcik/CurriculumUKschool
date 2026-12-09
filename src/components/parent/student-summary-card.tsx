import type { StudentSummary } from "@/modules/learning-analytics/student-summary";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/London",
});

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** What a parent sees about one student on the dashboard (M5). */
export function StudentSummaryText({ summary }: { summary: StudentSummary }) {
  if (!summary.lastPractisedAt) {
    return (
      <p>
        Not practised yet.
        {summary.nextStep ? ` Suggested first step: ${summary.nextStep}.` : ""}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      {summary.subjects.map((subject) => (
        <p key={subject.subjectId}>
          {subject.subjectName}: {subject.started} of{" "}
          {plural(subject.objectives, "objective")} started,{" "}
          {subject.confidentOrAbove} at Confident or above.
        </p>
      ))}
      <p>
        {plural(summary.gaps, "knowledge gap")} · {summary.revisionDue} due for
        revision · Last practised {dateFormat.format(summary.lastPractisedAt)}.
      </p>
      {summary.nextStep ? (
        <p className="font-medium text-slate-900">Next: {summary.nextStep}.</p>
      ) : null}
    </div>
  );
}
