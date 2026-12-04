import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/learn/breadcrumbs";
import { requireRole } from "@/infrastructure/auth/access";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";

export default function SubjectPage(
  props: PageProps<"/student/learn/[subjectId]">,
) {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Subject params={props.params} />
    </Suspense>
  );
}

async function Subject({
  params,
}: {
  params: PageProps<"/student/learn/[subjectId]">["params"];
}) {
  await requireRole("student");
  const { subjectId } = await params;
  const subject = await getCurriculumCatalog().getSubject(subjectId);
  if (!subject) notFound();

  return (
    <>
      <title>{subject.name}</title>
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/student" },
          { label: "Learn", href: "/student/learn" },
          { label: subject.name },
        ]}
      />
      <h1 className="text-3xl font-bold">{subject.name}</h1>
      <p className="text-lg">Pick a learning world to explore.</p>
      <ol aria-label="Learning worlds" className="grid gap-4 sm:grid-cols-2">
        {subject.topics.map((topic) => {
          const minutes = topic.lessons.reduce(
            (total, lesson) => total + lesson.estimatedMinutes,
            0,
          );
          return (
            <li
              key={topic.id}
              className="flex flex-col gap-1 rounded-lg border border-slate-300 p-4"
            >
              <h2 className="text-xl font-semibold">
                <Link
                  href={`/student/learn/${subject.id}/${topic.id}`}
                  className="underline underline-offset-4"
                >
                  {topic.name}
                </Link>
              </h2>
              <p className="text-slate-700">
                {topic.lessons.length} lessons · about {minutes} minutes
              </p>
            </li>
          );
        })}
      </ol>
    </>
  );
}
