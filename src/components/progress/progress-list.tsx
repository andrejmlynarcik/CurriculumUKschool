import Link from "next/link";

import type { LessonProgressRow } from "@/modules/learning-analytics/progress-overview";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/London",
});

/**
 * Practice progress per lesson. Correct answers and answers given
 * without help are shown separately (CLAUDE.md section 12).
 */
export function ProgressList({
  rows,
  linkLessons,
  emptyText,
}: {
  rows: readonly LessonProgressRow[];
  /** Link each lesson to its page (for the student). */
  linkLessons: boolean;
  emptyText: string;
}) {
  if (rows.every((row) => row.progress.lastPractisedAt === null)) {
    return <p>{emptyText}</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const { progress } = row;
        const href = `/student/learn/${row.subjectId}/${row.topicId}/${row.lessonId}`;
        return (
          <li
            key={row.lessonId}
            className="rounded-lg border border-slate-300 bg-white p-4"
          >
            <p className="text-sm text-slate-600">{row.topicName}</p>
            <p className="font-semibold">
              {linkLessons ? (
                <Link href={href} className="underline">
                  {row.lessonTitle}
                </Link>
              ) : (
                row.lessonTitle
              )}
            </p>
            {progress.lastPractisedAt ? (
              <>
                <p>
                  {progress.correct} of {progress.questionCount} questions
                  correct, {progress.independent} without help
                </p>
                <p className="text-sm text-slate-600">
                  Last practised {dateFormat.format(progress.lastPractisedAt)}
                </p>
              </>
            ) : (
              <p>Not practised yet</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
