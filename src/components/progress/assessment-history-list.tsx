import type { SupportLevel } from "@/modules/assessment/practice";
import type { AssessmentHistory } from "@/modules/learning-analytics/assessment-history";

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
});

const supportText: Record<SupportLevel, string> = {
  independent: "on their own",
  with_hints: "with hints",
  after_worked_example: "after seeing the worked solution",
};

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Recent practice answers, by day, for a parent (M5). Each answer says
 * in words whether it was right and how much help was used, so nothing
 * depends on colour alone.
 */
export function AssessmentHistoryList({
  history,
}: {
  history: AssessmentHistory;
}) {
  if (history.days.length === 0) {
    return <p>No answers yet. They appear here after practice.</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      {history.days.map((day) => (
        <section
          key={day.day}
          aria-labelledby={`history-${day.day}`}
          className="flex flex-col gap-3"
        >
          <h3 id={`history-${day.day}`} className="text-lg font-semibold">
            {dayFormat.format(new Date(`${day.day}T12:00:00Z`))}
          </h3>
          <p className="text-slate-700">
            {plural(day.answered, "answer")}: {day.correct} correct,{" "}
            {day.correctOnOwn} of them on their own.
          </p>
          <ul className="flex flex-col gap-2">
            {day.entries.map((entry) => (
              <li
                key={`${entry.questionId}-${entry.at.getTime()}`}
                className="flex flex-col gap-1 rounded-lg border border-slate-300 bg-white p-3 text-slate-900"
              >
                <p className="text-sm text-slate-600">
                  {timeFormat.format(entry.at)}
                  {entry.topicName ? ` · ${entry.topicName}` : ""}
                </p>
                <p className="font-semibold">
                  {entry.prompt ?? "A question that is no longer used"}
                </p>
                <p
                  className={
                    entry.result === "correct"
                      ? "text-green-800"
                      : "text-red-800"
                  }
                >
                  {entry.result === "correct"
                    ? `Correct, ${supportText[entry.support]}`
                    : "Not correct"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {history.totalAnswers > history.shownAnswers ? (
        <p className="text-slate-700">
          Showing the latest {history.shownAnswers} of{" "}
          {plural(history.totalAnswers, "answer")}.
        </p>
      ) : null}
    </div>
  );
}
