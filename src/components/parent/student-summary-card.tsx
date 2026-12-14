import { readinessLabels } from "@/components/progress/exam-readiness-list";
import { daysLeftText } from "@/modules/exam-preparation/exam-overview";
import type { RevisionInsight } from "@/modules/exam-preparation/revision-insights";
import type { StudentSummary } from "@/modules/learning-analytics/student-summary";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/London",
});

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** The next exam in one line (M7 step 4). */
function NextExamText({ exam }: { exam: RevisionInsight }) {
  return (
    <p>
      Next exam: {exam.title}, {daysLeftText(exam.daysLeft)}. {exam.readyTopics}{" "}
      of {plural(exam.topics, "topic")} ready ({readinessLabels[exam.level]}).
      {exam.soon ? <strong className="font-semibold"> Soon.</strong> : null}
    </p>
  );
}

/** What a parent sees about one student on the dashboard (M5, M7). */
export function StudentSummaryText({
  summary,
}: {
  summary: StudentSummary & { nextExam?: RevisionInsight | null };
}) {
  const nextExam = summary.nextExam ? (
    <NextExamText exam={summary.nextExam} />
  ) : null;
  if (!summary.lastPractisedAt) {
    return (
      <div className="flex flex-col gap-1">
        <p>
          Not practised yet.
          {summary.nextStep
            ? ` Suggested first step: ${summary.nextStep}.`
            : ""}
        </p>
        {nextExam}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      {nextExam}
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
