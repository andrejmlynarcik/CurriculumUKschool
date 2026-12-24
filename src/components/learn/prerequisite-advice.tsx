import Link from "next/link";

import { masteryLabels } from "@/components/progress/mastery-list";
import type { ObjectiveMasteryRow } from "@/modules/learning-analytics/mastery-overview";

/**
 * Advice to practise what a lesson builds on first (ADR-012). Never a
 * lock: the student can always carry on.
 */
export function PrerequisiteAdvice({
  rows,
}: {
  rows: readonly ObjectiveMasteryRow[];
}) {
  if (rows.length === 0) return null;
  return (
    <section
      aria-labelledby="builds-on"
      className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
    >
      <h2 id="builds-on" className="text-lg font-semibold">
        This lesson builds on
      </h2>
      <ul className="flex list-disc flex-col gap-1 pl-6">
        {rows.map((row) => (
          <li key={row.objectiveId}>
            <Link
              href={`/student/learn/${row.subjectId}/${row.topicId}/${row.lessonId}`}
              className="font-semibold underline"
            >
              {row.statement}
            </Link>{" "}
            (you are at {masteryLabels[row.level]})
          </li>
        ))}
      </ul>
      <p>
        You might practise {rows.length === 1 ? "that" : "those"} first. Or
        carry on: it is up to you.
      </p>
    </section>
  );
}
