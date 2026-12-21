import Link from "next/link";

import type { LessonProgressRow } from "@/modules/learning-analytics/progress-overview";

import { CollapsibleGroup } from "./collapsible-group";
import { groupBySubjectAndTopic } from "./group-rows";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/London",
});

function practisedSummary(rows: readonly LessonProgressRow[]): string {
  const practised = rows.filter((row) => row.progress.lastPractisedAt).length;
  return `${practised} of ${rows.length} ${rows.length === 1 ? "lesson" : "lessons"} practised`;
}

function topicSummary(rows: readonly LessonProgressRow[]): string {
  const correct = rows.reduce((sum, row) => sum + row.progress.correct, 0);
  const questions = rows.reduce(
    (sum, row) => sum + row.progress.questionCount,
    0,
  );
  return `${practisedSummary(rows)} · ${correct} of ${questions} questions correct`;
}

/**
 * Practice progress per lesson, grouped by subject and topic, each group
 * closed with a summary. Correct answers and answers given without help
 * are shown separately (CLAUDE.md section 12).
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
    <div className="flex flex-col gap-3">
      {groupBySubjectAndTopic(rows).map((subject) => (
        <CollapsibleGroup
          key={subject.subjectId}
          level={3}
          title={subject.subjectName}
          summary={practisedSummary(subject.rows)}
        >
          {subject.topics.map((topic) => (
            <CollapsibleGroup
              key={topic.topicId}
              level={4}
              title={topic.topicName}
              summary={topicSummary(topic.rows)}
            >
              <ul className="flex flex-col gap-3">
                {topic.rows.map((row) => {
                  const { progress } = row;
                  const href = `/student/learn/${row.subjectId}/${row.topicId}/${row.lessonId}`;
                  return (
                    <li
                      key={row.lessonId}
                      className="rounded-lg border border-slate-300 bg-white p-4"
                    >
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
                            {progress.correct} of {progress.questionCount}{" "}
                            questions correct, {progress.independent} without
                            help
                          </p>
                          <p className="text-sm text-slate-600">
                            Last practised{" "}
                            {dateFormat.format(progress.lastPractisedAt)}
                          </p>
                        </>
                      ) : (
                        <p>Not practised yet</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CollapsibleGroup>
          ))}
        </CollapsibleGroup>
      ))}
    </div>
  );
}
