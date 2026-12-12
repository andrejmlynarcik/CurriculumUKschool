import Link from "next/link";

import {
  concernText,
  type ObjectiveForReadiness,
  type ReadinessLevel,
  type TopicReadiness,
} from "@/modules/adaptive-learning/exam-readiness";

export const readinessLabels: Record<ReadinessLevel, string> = {
  not_started: "Not started",
  building: "Building up",
  nearly_ready: "Nearly ready",
  ready: "Ready",
};

const badgeColours: Record<ReadinessLevel, string> = {
  not_started: "bg-slate-100 text-slate-800",
  building: "bg-amber-100 text-amber-950",
  nearly_ready: "bg-sky-100 text-sky-950",
  ready: "bg-emerald-700 text-white",
};

/**
 * Exam readiness per topic (ADR-016), with why and what to work on
 * first. Readiness that rests on questions not reviewed yet is marked as
 * a practice estimate. With `reviseLinks` (the student's own page), each
 * topic links to its revision set.
 */
export function ExamReadinessList({
  topics,
  reviseLinks = false,
}: {
  topics: readonly TopicReadiness<ObjectiveForReadiness>[];
  reviseLinks?: boolean;
}) {
  if (topics.length === 0) {
    return <p>No topics have practice questions yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {topics.map((topic) => (
        <li
          key={`${topic.subjectId}/${topic.topicId}`}
          className="flex flex-col gap-1 rounded-lg border border-slate-300 bg-white p-4 text-slate-900"
        >
          <p className="text-sm text-slate-600">{topic.subjectName}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{topic.topicName}</h3>
            <p
              className={`rounded-full px-3 py-1 text-sm font-semibold ${badgeColours[topic.level]}`}
            >
              {readinessLabels[topic.level]}
              {topic.formal || topic.level === "not_started" ? null : (
                <span className="sr-only"> (practice estimate)</span>
              )}
            </p>
          </div>
          <p className="text-slate-700">{topic.reason}</p>
          {topic.toWorkOn.length > 0 && topic.level !== "not_started" ? (
            <>
              <p className="text-slate-700">Work on next:</p>
              <ul className="list-disc pl-6 text-slate-700">
                {topic.toWorkOn.map((item) => (
                  <li key={item.objective.objectiveId}>
                    {item.objective.statement} (
                    {concernText(item.concern, item.objective.level)})
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {topic.formal || topic.level === "not_started" ? null : (
            <p className="text-sm text-slate-600">
              Practice estimate: some of these questions have not been reviewed
              yet.
            </p>
          )}
          {reviseLinks ? (
            <p>
              <Link
                href={`/student/learn/${topic.subjectId}/${topic.topicId}/revise`}
                className="underline"
              >
                Revise {topic.topicName}
              </Link>
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
