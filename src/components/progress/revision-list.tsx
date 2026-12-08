import Link from "next/link";

import type { RevisionSchedule } from "@/modules/adaptive-learning/revision";
import type { ObjectiveMasteryRow } from "@/modules/learning-analytics/mastery-overview";

import { masteryLabels } from "./mastery-list";

export type RevisionRow = ObjectiveMasteryRow & { revision: RevisionSchedule };

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/London",
});

/**
 * What to revise now, and what comes up next (ADR-011). Each item says
 * why it is scheduled then.
 */
export function RevisionList({
  rows,
  linkLessons,
}: {
  rows: readonly RevisionRow[];
  /** Link each objective to its lesson's practice (for the student). */
  linkLessons: boolean;
}) {
  if (rows.length === 0) {
    return <p>Nothing to revise yet: revision starts after practice.</p>;
  }
  const due = rows.filter((row) => row.revision.due);
  const later = rows.filter((row) => !row.revision.due).slice(0, 3);

  const item = (row: RevisionRow) => {
    const href = `/student/learn/${row.subjectId}/${row.topicId}/${row.lessonId}/practice`;
    return (
      <li
        key={row.objectiveId}
        className="flex flex-col gap-1 rounded-lg border border-slate-300 bg-white p-4 text-slate-900"
      >
        <p className="text-sm text-slate-600">
          {row.topicName} · {masteryLabels[row.level]}
        </p>
        <p className="font-semibold">
          {linkLessons ? (
            <Link href={href} className="underline">
              {row.statement}
            </Link>
          ) : (
            row.statement
          )}
        </p>
        <p className="text-slate-700">
          {row.revision.due
            ? "Due now. "
            : `Due ${dateFormat.format(row.revision.dueAt)}. `}
          {row.revision.reason}
        </p>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Due now" className="flex flex-col gap-3">
        {due.length === 0 ? (
          <p>Nothing is due now.</p>
        ) : (
          <ul className="flex flex-col gap-3">{due.map(item)}</ul>
        )}
      </section>
      {later.length > 0 ? (
        <section aria-label="Coming up" className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold">Coming up</h3>
          <ul className="flex flex-col gap-3">{later.map(item)}</ul>
        </section>
      ) : null}
    </div>
  );
}
