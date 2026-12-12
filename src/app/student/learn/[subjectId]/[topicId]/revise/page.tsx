import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PracticeSession } from "@/components/assessment/practice-session";
import { Breadcrumbs, DraftBadge } from "@/components/learn/breadcrumbs";
import { readinessLabels } from "@/components/progress/exam-readiness-list";
import { getTopicRevision } from "@/infrastructure/assessment/topic-revision";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { concernText } from "@/modules/adaptive-learning/exam-readiness";
import { toPracticeQuestion } from "@/modules/assessment/practice";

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
  const [subject, topic, revision] = await Promise.all([
    catalog.getSubject(subjectId),
    catalog.getTopic(subjectId, topicId),
    getTopicRevision(student.id, subjectId, topicId),
  ]);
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
      {/* Only the public view crosses to the browser: no answers. */}
      <PracticeSession
        questions={questions.map(({ question, review }) =>
          toPracticeQuestion(question, review),
        )}
        finishHref="/student"
        finishLabel="Back to your dashboard"
      />
    </>
  );
}
