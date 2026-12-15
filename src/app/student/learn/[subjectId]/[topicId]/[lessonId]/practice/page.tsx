import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PracticeSession } from "@/components/assessment/practice-session";
import { Breadcrumbs, DraftBadge } from "@/components/learn/breadcrumbs";
import { offerAiTutor } from "@/infrastructure/ai";
import { getQuestionsAnsweredOnOwn } from "@/infrastructure/assessment/progress-overview";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { orderForPractice } from "@/modules/adaptive-learning/practice-order";
import { toPracticeQuestion } from "@/modules/assessment/practice";

type Params =
  PageProps<"/student/learn/[subjectId]/[topicId]/[lessonId]/practice">["params"];

export default function PracticePage(
  props: PageProps<"/student/learn/[subjectId]/[topicId]/[lessonId]/practice">,
) {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Practice params={props.params} />
    </Suspense>
  );
}

async function Practice({ params }: { params: Params }) {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  const { subjectId, topicId, lessonId } = await params;
  const catalog = getCurriculumCatalog();
  const [subject, topic] = await Promise.all([
    catalog.getSubject(subjectId),
    catalog.getTopic(subjectId, topicId),
  ]);
  const index = topic?.lessons.findIndex((l) => l.id === lessonId) ?? -1;
  const lesson = topic?.lessons[index];
  const [questions, answeredOnOwn] = lesson
    ? await Promise.all([
        catalog.getLessonQuestions(lesson.id),
        getQuestionsAnsweredOnOwn(student.id),
      ])
    : [[], new Set<string>()];
  if (!subject || !topic || !lesson || questions.length === 0) notFound();

  const topicHref = `/student/learn/${subject.id}/${topic.id}`;
  const lessonHref = `${topicHref}/${lesson.id}`;
  const next = topic.lessons[index + 1];
  const ordered = orderForPractice(questions, answeredOnOwn);
  const reviewCount = ordered.filter((entry) => entry.review).length;
  const unreviewed = questions.some(
    (question) =>
      question.status !== "approved" && question.status !== "published",
  );

  return (
    <>
      <title>{`Practise: ${lesson.title}`}</title>
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/student" },
          { label: "Learn", href: "/student/learn" },
          { label: subject.name, href: `/student/learn/${subject.id}` },
          { label: topic.name, href: topicHref },
          { label: lesson.title, href: lessonHref },
          { label: "Practise" },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Practise: {lesson.title}</h1>
        {unreviewed ? (
          <p>
            <DraftBadge />
          </p>
        ) : null}
        {reviewCount > 0 && reviewCount < ordered.length ? (
          <p className="text-slate-700">
            Starting with the questions you have not answered on your own yet.
            The {reviewCount} you have come at the end, as review.
          </p>
        ) : reviewCount > 0 ? (
          <p className="text-slate-700">
            You have answered all of these on your own before: a good review.
          </p>
        ) : null}
      </header>
      {/* Only the public view crosses to the browser: no answers. */}
      <PracticeSession
        aiTutor={await offerAiTutor(student.id)}
        questions={ordered.map(({ question, review }) =>
          toPracticeQuestion(question, review),
        )}
        finishHref={next ? `${topicHref}/${next.id}` : topicHref}
        finishLabel={
          next ? `Next lesson: ${next.title}` : `Back to ${topic.name}`
        }
      />
    </>
  );
}
