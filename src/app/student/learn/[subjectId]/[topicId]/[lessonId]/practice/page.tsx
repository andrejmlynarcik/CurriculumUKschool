import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PracticeSession } from "@/components/assessment/practice-session";
import { Breadcrumbs, DraftBadge } from "@/components/learn/breadcrumbs";
import { requireRole } from "@/infrastructure/auth/access";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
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
  await requireRole("student");
  const { subjectId, topicId, lessonId } = await params;
  const catalog = getCurriculumCatalog();
  const [subject, topic] = await Promise.all([
    catalog.getSubject(subjectId),
    catalog.getTopic(subjectId, topicId),
  ]);
  const index = topic?.lessons.findIndex((l) => l.id === lessonId) ?? -1;
  const lesson = topic?.lessons[index];
  const questions = lesson ? await catalog.getLessonQuestions(lesson.id) : [];
  if (!subject || !topic || !lesson || questions.length === 0) notFound();

  const topicHref = `/student/learn/${subject.id}/${topic.id}`;
  const lessonHref = `${topicHref}/${lesson.id}`;
  const next = topic.lessons[index + 1];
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
      </header>
      {/* Only the public view crosses to the browser: no answers. */}
      <PracticeSession
        questions={questions.map(toPracticeQuestion)}
        finishHref={next ? `${topicHref}/${next.id}` : topicHref}
        finishLabel={
          next ? `Next lesson: ${next.title}` : `Back to ${topic.name}`
        }
      />
    </>
  );
}
