import Link from "next/link";

import type { Recommendation } from "@/modules/adaptive-learning/recommendations";
import type { ObjectiveMasteryRow } from "@/modules/learning-analytics/mastery-overview";
import type { LessonProgressRow } from "@/modules/learning-analytics/progress-overview";

import { SubjectArt, subjectBackground } from "./subject-look";

const buttons = {
  start: "Start",
  revise: "Revise",
  practise_again: "Try again",
} as const;

/** The most important next step (ADR-015), as one large card. */
export function NextStepCard({
  step,
  lessons,
}: {
  step: Recommendation<ObjectiveMasteryRow> | undefined;
  /** Every lesson, for how far the student is in this topic. */
  lessons: readonly LessonProgressRow[];
}) {
  if (!step) {
    return (
      <div className="card flex flex-col items-start gap-4">
        <p>You are up to date. Pick anything you like.</p>
        <Link href="/student/learn" className="btn btn-primary">
          Choose a subject
        </Link>
      </div>
    );
  }
  const { objective, kind } = step;
  const topic = lessons.filter(
    (row) =>
      row.subjectId === objective.subjectId &&
      row.topicId === objective.topicId,
  );
  const practised = topic.filter((row) => row.progress.lastPractisedAt).length;
  const lesson = `/student/learn/${objective.subjectId}/${objective.topicId}/${objective.lessonId}`;
  return (
    <div
      className={`relative flex flex-col gap-3 overflow-hidden rounded-[1.75rem] p-5 ${subjectBackground(objective.subjectId)}`}
    >
      <p className="text-sm text-slate-800">
        {objective.subjectName} · {objective.topicName}
      </p>
      <h3 className="text-2xl leading-tight font-bold">
        {objective.lessonTitle}
      </h3>
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
          {kind === "start" ? null : (
            <p className="text-sm text-slate-800">{step.reason}</p>
          )}
          <div className="flex w-full max-w-40 flex-col gap-2">
            <p className="text-sm text-slate-800">
              {practised} of {topic.length} lessons practised
            </p>
            <div aria-hidden="true" className="h-2 rounded-full bg-white">
              <div
                className="bg-ink h-2 rounded-full"
                style={{
                  width: `${(practised / Math.max(topic.length, 1)) * 100}%`,
                }}
              />
            </div>
          </div>
          <Link
            href={kind === "start" ? lesson : `${lesson}/practice`}
            aria-label={`${buttons[kind]}: ${objective.lessonTitle}`}
            className="btn btn-primary"
          >
            {buttons[kind]}
          </Link>
        </div>
        <SubjectArt
          subjectId={objective.subjectId}
          className="size-28 shrink-0 min-[22rem]:size-36"
        />
      </div>
    </div>
  );
}
