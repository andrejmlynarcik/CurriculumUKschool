import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ExplainAnotherWay } from "@/components/ai-tutor/explain-another-way";
import { Breadcrumbs, DraftBadge } from "@/components/learn/breadcrumbs";
import { LessonBody } from "@/components/learn/lesson-body";
import { PrerequisiteAdvice } from "@/components/learn/prerequisite-advice";
import { offerAiTutor } from "@/infrastructure/ai";
import { getMasteryOverview } from "@/infrastructure/assessment/progress-overview";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { prerequisitesToReview } from "@/modules/adaptive-learning/prerequisites";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";

type Params =
  PageProps<"/student/learn/[subjectId]/[topicId]/[lessonId]">["params"];

export default function LessonPage(
  props: PageProps<"/student/learn/[subjectId]/[topicId]/[lessonId]">,
) {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Lesson params={props.params} />
    </Suspense>
  );
}

async function Lesson({ params }: { params: Params }) {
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
  const [body, questions, mastery, aiTutor] = lesson
    ? await Promise.all([
        catalog.getLessonBody(lesson.id),
        catalog.getLessonQuestions(lesson.id),
        getMasteryOverview(student.id),
        offerAiTutor(student.id),
      ])
    : [null, [], [], false];
  if (!subject || !topic || !lesson || !body) notFound();
  const toReview = prerequisitesToReview(
    lesson.objectives,
    new Map(mastery.map((row) => [row.objectiveId, row])),
  );

  const topicHref = `/student/learn/${subject.id}/${topic.id}`;
  const previous = topic.lessons[index - 1];
  const next = topic.lessons[index + 1];

  return (
    <>
      <title>{lesson.title}</title>
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/student" },
          { label: "Learn", href: "/student/learn" },
          { label: subject.name, href: `/student/learn/${subject.id}` },
          { label: topic.name, href: topicHref },
          { label: lesson.title },
        ]}
      />
      <article className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-slate-700">
            Lesson {index + 1} of {topic.lessons.length} · About{" "}
            {lesson.estimatedMinutes} minutes
          </p>
          <h1 className="text-3xl font-bold">{lesson.title}</h1>
          {lesson.unreviewed ? (
            <p>
              <DraftBadge />
            </p>
          ) : null}
        </header>
        <section
          aria-labelledby="objectives"
          className="rounded-lg border border-indigo-200 bg-indigo-50 p-4"
        >
          <h2 id="objectives" className="text-lg font-semibold">
            By the end you will be able to
          </h2>
          <ul className="mt-2 list-disc pl-6">
            {lesson.objectives.map((objective) => (
              <li key={objective.id}>{objective.statement}</li>
            ))}
          </ul>
        </section>
        <PrerequisiteAdvice rows={toReview} />
        <LessonBody blocks={body} />
      </article>
      {aiTutor ? <ExplainAnotherWay lessonId={lesson.id} /> : null}
      {questions.length > 0 ? (
        <section
          aria-labelledby="practise"
          className="flex flex-col items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4"
        >
          <h2 id="practise" className="text-xl font-semibold">
            Ready to practise?
          </h2>
          <p>
            {questions.length}{" "}
            {questions.length === 1 ? "question" : "questions"} on this lesson,
            with hints if you need them.
          </p>
          <Link
            href={`${topicHref}/${lesson.id}/practice`}
            className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 font-semibold text-white"
          >
            Practise this lesson
          </Link>
        </section>
      ) : null}
      <nav
        aria-label="Lessons in this topic"
        className="flex flex-wrap justify-between gap-3 border-t border-slate-300 pt-4"
      >
        {previous ? (
          <Link
            href={`${topicHref}/${previous.id}`}
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            ← Previous: {previous.title}
          </Link>
        ) : (
          <span />
        )}
        <Link
          href={next ? `${topicHref}/${next.id}` : topicHref}
          className="inline-flex min-h-11 items-center rounded-lg bg-indigo-700 px-4 font-semibold text-white"
        >
          {next ? `Next: ${next.title} →` : `Back to ${topic.name}`}
        </Link>
      </nav>
    </>
  );
}
