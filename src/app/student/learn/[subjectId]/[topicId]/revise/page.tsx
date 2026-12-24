import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PracticeSession } from "@/components/assessment/practice-session";
import { StartAssessmentButton } from "@/components/assessment/start-assessment-button";
import { Breadcrumbs, DraftBadge } from "@/components/learn/breadcrumbs";
import { readinessLabels } from "@/components/progress/exam-readiness-list";
import { offerAiTutor } from "@/infrastructure/ai";
import { getTopicRevision } from "@/infrastructure/assessment/topic-revision";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getExamSchedules } from "@/infrastructure/repositories";
import { concernText } from "@/modules/adaptive-learning/exam-readiness";
import { toPracticeQuestion } from "@/modules/assessment/practice";
import {
  assessmentRules,
  minutesAllowed,
} from "@/modules/exam-preparation/assessments";
import { extraTimeInUse } from "@/modules/exam-preparation/exams";

type Params =
  PageProps<"/student/learn/[subjectId]/[topicId]/revise">["params"];

export default function RevisePage(
  props: PageProps<"/student/learn/[subjectId]/[topicId]/revise">,
) {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Revise params={props.params} />
    </Suspense>
  );
}

async function Revise({ params }: { params: Params }) {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  const { subjectId, topicId } = await params;
  const catalog = getCurriculumCatalog();
  const [subject, topic, revision, settings] = await Promise.all([
    catalog.getSubject(subjectId),
    catalog.getTopic(subjectId, topicId),
    getTopicRevision(student.id, subjectId, topicId),
    getExamSchedules().getSettings(student.id),
  ]);
  const extraTime = extraTimeInUse(settings);
  if (!subject || !topic || !revision || revision.questions.length === 0) {
    notFound();
  }

  const topicHref = `/student/learn/${subject.id}/${topic.id}`;
  const { readiness, focus, questions } = revision;
  const unreviewed = questions.some(
    ({ question }) =>
      question.status !== "approved" && question.status !== "published",
  );

  return (
    <>
      <title>{`Revise: ${topic.name}`}</title>
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/student" },
          { label: "Learn", href: "/student/learn" },
          { label: subject.name, href: `/student/learn/${subject.id}` },
          { label: topic.name, href: topicHref },
          { label: "Revise" },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Revise: {topic.name}</h1>
        {unreviewed ? (
          <p>
            <DraftBadge />
          </p>
        ) : null}
        <p className="text-slate-700">
          Readiness: {readinessLabels[readiness.level]}. {readiness.reason}
        </p>
        {focus.length > 0 ? (
          <>
            <p className="text-slate-700">
              {questions.length} questions, starting with:
            </p>
            <ul className="list-disc pl-6 text-slate-700">
              {focus.map((item) => (
                <li key={item.objective.objectiveId}>
                  {item.objective.statement} (
                  {concernText(item.concern, item.objective.level)})
                </li>
              ))}
            </ul>
            <p className="text-slate-700">
              Then one question from each of the other objectives, as a check.
            </p>
          </>
        ) : (
          <p className="text-slate-700">
            {questions.length} questions: one from each objective, to check it
            is still secure.
          </p>
        )}
      </header>
      <section
        aria-labelledby="timed-check"
        className="flex flex-col gap-2 rounded-lg border border-slate-300 p-4"
      >
        <h2 id="timed-check" className="text-xl font-semibold">
          Timed check
        </h2>
        <p className="text-slate-700">
          Ready to test yourself? Up to {assessmentRules.topicCheckQuestions}{" "}
          questions from across {topic.name}, about{" "}
          {minutesAllowed(assessmentRules.topicCheckQuestions, extraTime)}{" "}
          minutes
          {extraTime > 0 ? ` (with your ${extraTime}% extra time)` : ""}, no
          hints, results at the end.
        </p>
        {settings.extraTimePercent > extraTime ? (
          <p className="text-slate-700">
            Your parent set {settings.extraTimePercent}% extra time. To use it,
            say yes on{" "}
            <Link href="/student" className="underline">
              your dashboard
            </Link>{" "}
            before you start.
          </p>
        ) : null}
        <StartAssessmentButton
          start={{
            kind: "topic_check",
            subjectId: subject.id,
            topicId: topic.id,
          }}
          label="Start a timed check"
        />
      </section>
      <h2 className="text-xl font-semibold">Revision practice</h2>
      {/* Only the public view crosses to the browser: no answers. */}
      <PracticeSession
        aiTutor={await offerAiTutor(student.id)}
        questions={questions.map(({ question, review }) =>
          toPracticeQuestion(question, review),
        )}
        finishHref="/student"
        finishLabel="Back to your dashboard"
      />
    </>
  );
}
