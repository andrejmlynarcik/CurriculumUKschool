import type {
  KnowledgeGap,
  ObjectiveForAdvice,
  Recommendation,
} from "@/modules/adaptive-learning/recommendations";

import { masteryLabels } from "./mastery-list";

type Row = ObjectiveForAdvice & { topicName: string };

/** Objectives practised but not secure yet, each with why (ADR-015). */
export function KnowledgeGapList({
  gaps,
}: {
  gaps: readonly KnowledgeGap<Row>[];
}) {
  if (gaps.length === 0) {
    return (
      <p>
        No gaps found in what has been practised so far. Gaps appear when
        answers need help or recent answers are wrong.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {gaps.map((gap) => (
        <li
          key={gap.objective.objectiveId}
          className="flex flex-col gap-1 rounded-lg border border-slate-300 bg-white p-4 text-slate-900"
        >
          <p className="text-sm text-slate-600">
            {gap.objective.topicName} · {gap.objective.lessonTitle} ·{" "}
            {masteryLabels[gap.objective.level]}
          </p>
          <p className="font-semibold">{gap.objective.statement}</p>
          <p className="text-slate-700">
            {gap.kind === "not_on_own_yet"
              ? "Not yet answered without help. "
              : "Recent mistakes. "}
            {gap.reason}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Up to 3 suggested next steps, most important first (ADR-015). */
export function NextStepList({
  steps,
}: {
  steps: readonly Recommendation<Row>[];
}) {
  if (steps.length === 0) {
    return <p>Nothing to suggest right now: everything is on track.</p>;
  }
  return (
    <ol className="flex list-decimal flex-col gap-3 pl-6">
      {steps.map((step) => (
        <li key={step.objective.objectiveId} className="text-slate-900">
          <p className="font-semibold">{step.action}.</p>
          <p className="text-slate-700">Why: {step.reason}</p>
        </li>
      ))}
    </ol>
  );
}
