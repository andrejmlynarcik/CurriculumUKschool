import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Breadcrumbs, DraftBadge } from "@/components/learn/breadcrumbs";
import { requireRole } from "@/infrastructure/auth/access";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";

type Params = PageProps<"/student/learn/[subjectId]/[topicId]">["params"];

export default function TopicPage(
  props: PageProps<"/student/learn/[subjectId]/[topicId]">,
) {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Topic params={props.params} />
    </Suspense>
  );
}

async function Topic({ params }: { params: Params }) {
  await requireRole("student");
  const { subjectId, topicId } = await params;
  const catalog = getCurriculumCatalog();
  const [subject, topic] = await Promise.all([
    catalog.getSubject(subjectId),
    catalog.getTopic(subjectId, topicId),
  ]);
  if (!subject || !topic) notFound();

  return (
    <>
      <title>{topic.name}</title>
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/student" },
          { label: "Learn", href: "/student/learn" },
          { label: subject.name, href: `/student/learn/${subject.id}` },
          { label: topic.name },
        ]}
      />
      <h1 className="text-3xl font-bold">{topic.name}</h1>
      <p className="text-lg">
        Work through the lessons in order. Each one builds on the last.
      </p>
      <ol aria-label="Lessons" className="flex flex-col gap-3">
        {topic.lessons.map((lesson, index) => (
          <li
            key={lesson.id}
            className="flex flex-col gap-1 rounded-lg border border-slate-300 p-4"
          >
            <h2 className="text-lg font-semibold">
              <span className="text-slate-600">Lesson {index + 1}: </span>
              <Link
                href={`/student/learn/${subject.id}/${topic.id}/${lesson.id}`}
                className="underline underline-offset-4"
              >
                {lesson.title}
              </Link>
            </h2>
            <p className="flex flex-wrap items-center gap-2 text-slate-700">
              <span>About {lesson.estimatedMinutes} minutes</span>
              {lesson.unreviewed ? <DraftBadge /> : null}
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}
