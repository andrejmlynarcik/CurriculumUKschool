import Link from "next/link";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/London",
});

export interface RecentAssessment {
  id: string;
  title: string;
  startedAt: Date;
  inProgress: boolean;
  correct: number;
  questions: number;
}

/**
 * The student's latest timed checks and mock exams, newest first
 * (ADR-018). Links to the results only where the viewer is the student.
 */
export function RecentAssessmentsList({
  checks,
  linkResults = true,
  emptyText = "None yet. Start a timed check from a topic's revision page, or a mock exam from one of your exams.",
}: {
  checks: readonly RecentAssessment[];
  linkResults?: boolean;
  emptyText?: string;
}) {
  if (checks.length === 0) return <p>{emptyText}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {checks.map((check) => (
        <li key={check.id}>
          {linkResults ? (
            <Link
              href={`/student/assessments/${encodeURIComponent(check.id)}`}
              className="underline"
            >
              {check.title}
            </Link>
          ) : (
            check.title
          )}
          {", "}
          {dateFormat.format(check.startedAt)}:{" "}
          {check.inProgress
            ? "in progress"
            : `${check.correct} out of ${check.questions}`}
        </li>
      ))}
    </ul>
  );
}
