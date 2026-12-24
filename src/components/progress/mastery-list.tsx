import type { MasteryLevel } from "@/modules/adaptive-learning/mastery";
import type { ObjectiveMasteryRow } from "@/modules/learning-analytics/mastery-overview";

import { CollapsibleGroup } from "./collapsible-group";
import { groupBySubjectAndTopic } from "./group-rows";

export const masteryLabels: Record<MasteryLevel, string> = {
  not_started: "Not started",
  beginner: "Beginner",
  developing: "Developing",
  confident: "Confident",
  proficient: "Proficient",
  mastered: "Mastered",
};

const badgeColours: Record<MasteryLevel, string> = {
  not_started: "bg-slate-100 text-slate-800",
  beginner: "bg-amber-100 text-amber-950",
  developing: "bg-sky-100 text-sky-950",
  confident: "bg-indigo-100 text-indigo-950",
  proficient: "bg-emerald-100 text-emerald-950",
  mastered: "bg-emerald-700 text-white",
};

const confidentOrAbove: ReadonlySet<MasteryLevel> = new Set([
  "confident",
  "proficient",
  "mastered",
]);

const confidentCount = (rows: readonly ObjectiveMasteryRow[]) =>
  rows.filter((row) => confidentOrAbove.has(row.level)).length;

function masterySummary(rows: readonly ObjectiveMasteryRow[]): string {
  const started = rows.filter((row) => row.level !== "not_started").length;
  const confident = confidentCount(rows);
  return `${started} of ${rows.length} ${rows.length === 1 ? "objective" : "objectives"} started, ${confident} at Confident or above`;
}

/**
 * Mastery per learning objective, grouped by subject and topic, each
 * group closed with a summary, with the reason for each level
 * (ADR-010). A level that rests on questions not reviewed yet is shown
 * as a practice estimate, never as formal mastery.
 */
export function MasteryList({
  rows,
}: {
  rows: readonly ObjectiveMasteryRow[];
}) {
  if (rows.length === 0) {
    return <p>No learning objectives have practice questions yet.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      {groupBySubjectAndTopic(rows).map((subject) => (
        <CollapsibleGroup
          key={subject.subjectId}
          level={3}
          title={subject.subjectName}
          summary={masterySummary(subject.rows)}
          bar={confidentCount(subject.rows) / subject.rows.length}
        >
          {subject.topics.map((topic) => (
            <CollapsibleGroup
              key={topic.topicId}
              level={4}
              title={topic.topicName}
              summary={masterySummary(topic.rows)}
            >
              <ul className="flex flex-col gap-3">
                {topic.rows.map((row) => (
                  <li
                    key={row.objectiveId}
                    className="card flex flex-col gap-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{row.statement}</p>
                      <p
                        className={`rounded-full px-3 py-1 text-sm font-semibold ${badgeColours[row.level]}`}
                      >
                        {masteryLabels[row.level]}
                        {row.formal || row.level === "not_started" ? null : (
                          <span className="sr-only"> (practice estimate)</span>
                        )}
                      </p>
                    </div>
                    <p className="text-slate-700">{row.reason}</p>
                    {row.formal || row.level === "not_started" ? null : (
                      <p className="text-sm text-slate-600">
                        Practice estimate: these questions have not been
                        reviewed yet, so this is not formal mastery.
                        {row.formalLevel === "not_started"
                          ? null
                          : ` Formal record: ${masteryLabels[row.formalLevel]}.`}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </CollapsibleGroup>
          ))}
        </CollapsibleGroup>
      ))}
    </div>
  );
}
