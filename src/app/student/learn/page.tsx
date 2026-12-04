import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/learn/breadcrumbs";
import { requireRole } from "@/infrastructure/auth/access";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";

export const metadata: Metadata = { title: "Learn" };

export default function LearnPage() {
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Dashboard", href: "/student" }, { label: "Learn" }]}
      />
      <h1 className="text-3xl font-bold">Choose a subject</h1>
      <Suspense fallback={<p role="status">Loading subjects…</p>}>
        <Subjects />
      </Suspense>
    </>
  );
}

async function Subjects() {
  await requireRole("student");
  const subjects = await getCurriculumCatalog().listSubjects();

  if (subjects.length === 0) {
    return <p>There’s nothing to learn here yet. Check back soon!</p>;
  }
  return (
    <ul aria-label="Subjects" className="grid gap-4 sm:grid-cols-2">
      {subjects.map((subject) => (
        <li
          key={subject.id}
          className="flex flex-col gap-1 rounded-lg border border-slate-300 p-4"
        >
          <h2 className="text-xl font-semibold">
            <Link
              href={`/student/learn/${subject.id}`}
              className="underline underline-offset-4"
            >
              {subject.name}
            </Link>
          </h2>
          <p className="text-slate-700">
            {subject.topics.length === 1
              ? "1 learning world"
              : `${subject.topics.length} learning worlds`}
          </p>
        </li>
      ))}
    </ul>
  );
}
