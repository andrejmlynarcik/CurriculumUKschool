import type { ExtraTimePercent } from "@/modules/exam-preparation/assessments";

import { StudentChoice } from "./student-choice";

/**
 * What the student's parent has allowed and the student decides on
 * (ADR-025). Shows nothing when there is nothing to decide.
 */
export function StudentChoices({
  aiTutor,
  extraTime,
}: {
  aiTutor: { tutorOn: boolean; agreed: boolean };
  extraTime: { percent: ExtraTimePercent; agreed: boolean };
}) {
  if (!aiTutor.tutorOn && extraTime.percent === 0) return null;
  return (
    <section aria-labelledby="choices-heading" className="flex flex-col gap-4">
      <h2 id="choices-heading" className="text-2xl font-semibold">
        Your choices
      </h2>
      <p className="max-w-prose text-slate-700">
        Your parent said yes to these, but it&apos;s up to you too. You
        don&apos;t have to agree, and you can change your mind at any time.
      </p>
      {aiTutor.tutorOn ? (
        <StudentChoice
          title="AI tutor"
          url="/api/v1/student/ai-tutor"
          agreed={aiTutor.agreed}
          yesLabel="Yes, I want to use the AI tutor"
          stopLabel="Stop using the AI tutor"
        >
          <p>
            It can explain why an answer was wrong, or explain a lesson another
            way. When you ask, we send the question, the right answer and your
            answer to an AI company (Groq or Cloudflare). We never send your
            name.
          </p>
          <p>If you say no, everything else still works.</p>
        </StudentChoice>
      ) : null}
      {extraTime.percent > 0 ? (
        <StudentChoice
          // A new amount is a new question.
          key={extraTime.percent}
          title={`${extraTime.percent}% extra time`}
          url="/api/v1/student/extra-time"
          body={{ extraTimePercent: extraTime.percent }}
          agreed={extraTime.agreed}
          yesLabel="Yes, use my extra time"
          stopLabel="Stop using extra time"
        >
          <p>
            This gives you longer in timed checks and mock exams. We keep the
            amount, never the reason. Only you and your parent can see it.
          </p>
          <p>If you say no, your checks and mock exams use the normal time.</p>
        </StudentChoice>
      ) : null}
    </section>
  );
}
