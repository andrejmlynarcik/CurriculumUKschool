import { GraphFigure } from "@/components/curriculum/graph-figure";
import type { AssessmentPage } from "@/infrastructure/exams/assessment-view";

type Finished = Extract<AssessmentPage, { status: "finished" }>;

/** Results of a finished timed assessment (ADR-018). */
export function AssessmentResults({ page }: { page: Finished }) {
  const { score } = page;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="score" className="flex flex-col gap-2">
        <h2 id="score" className="text-2xl font-bold">
          Your score: {score.correct} out of {score.questions}
        </h2>
        <p className="text-slate-700">
          You answered {score.answered} of {score.questions} questions in{" "}
          {page.minutesTaken} {page.minutesTaken === 1 ? "minute" : "minutes"}.
          These count towards what you know, as answers without help.
        </p>
        {page.estimate ? (
          <p className="text-sm text-slate-600">
            Practice estimate: some of these questions have not been reviewed
            yet.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="by-objective" className="flex flex-col gap-2">
        <h2 id="by-objective" className="text-xl font-semibold">
          By objective
        </h2>
        <ul className="flex flex-col gap-1">
          {page.byObjective.map((row) => (
            <li key={row.objectiveId}>
              {row.statement}: {row.correct} of {row.questions} correct
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="questions" className="flex flex-col gap-3">
        <h2 id="questions" className="text-xl font-semibold">
          Each question
        </h2>
        <ol className="flex flex-col gap-3">
          {page.questions.map((question, index) => (
            <li
              key={question.id}
              className="flex flex-col gap-1 rounded-lg border border-slate-300 p-4"
            >
              <h3 className="font-semibold">
                <span className="text-slate-600">Question {index + 1}: </span>
                {question.prompt}
              </h3>
              {question.figure ? <GraphFigure graph={question.figure} /> : null}
              <p
                className={
                  question.result === "correct"
                    ? "font-semibold text-emerald-800"
                    : "font-semibold text-amber-900"
                }
              >
                {question.result === "correct"
                  ? "Correct"
                  : question.result === "incorrect"
                    ? "Not correct"
                    : "Not answered"}
              </p>
              {question.answer ? <p>Answer: {question.answer}</p> : null}
              {question.explanation ? (
                <p className="text-slate-700">{question.explanation}</p>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
