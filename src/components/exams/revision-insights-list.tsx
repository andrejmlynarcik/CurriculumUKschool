import { readinessLabels } from "@/components/progress/exam-readiness-list";
import { daysLeftText } from "@/modules/exam-preparation/exam-overview";
import {
  suggestionText,
  type RevisionInsight,
} from "@/modules/exam-preparation/revision-insights";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const longDate = (day: string) =>
  dateFormat.format(new Date(`${day}T12:00:00Z`));

/**
 * Readiness against each upcoming exam, for a parent (M7 step 4,
 * ADR-016): days left, topics still to work on, the latest mock exam
 * score and one suggestion.
 */
export function RevisionInsightsList({
  insights,
  displayName,
}: {
  insights: readonly RevisionInsight[];
  displayName: string;
}) {
  if (insights.length === 0) {
    return <p>No upcoming exams. Add one under Exams to see insights.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {insights.map((insight) => (
        <li
          key={insight.examId}
          className="flex flex-col gap-2 rounded-lg border border-slate-300 bg-white p-4 text-slate-900"
        >
          <h3 className="font-semibold">
            {insight.title}: {daysLeftText(insight.daysLeft)} (
            {longDate(insight.date)})
          </h3>
          <p>
            {insight.readyTopics} of {insight.topics} topics ready. Overall:{" "}
            {readinessLabels[insight.level]}.
            {insight.soon ? (
              <strong className="font-semibold"> The exam is soon.</strong>
            ) : null}
          </p>
          {insight.notReady.length > 0 ? (
            <ul className="list-disc pl-6 text-slate-700">
              {insight.notReady.map((topic) => (
                <li key={topic.topicId}>
                  {topic.topicName} ({readinessLabels[topic.level]})
                  {topic.workOn.length > 0
                    ? `: ${topic.workOn.join("; ")}`
                    : ""}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-slate-700">
            {insight.latestMock
              ? `Latest mock exam: ${insight.latestMock.correct} out of ${insight.latestMock.questions}.`
              : "No mock exam taken for this exam yet."}
          </p>
          <p className="font-medium">
            Suggestion: {suggestionText(insight.suggestion, displayName)}
          </p>
        </li>
      ))}
    </ul>
  );
}
