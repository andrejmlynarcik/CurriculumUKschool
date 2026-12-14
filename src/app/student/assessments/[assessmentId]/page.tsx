import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AssessmentResults } from "@/components/assessment/assessment-results";
import { AssessmentSession } from "@/components/assessment/assessment-session";
import { Breadcrumbs, DraftBadge } from "@/components/learn/breadcrumbs";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getAssessmentPage } from "@/infrastructure/exams/assessment-view";

type Params = PageProps<"/student/assessments/[assessmentId]">["params"];

export default function AssessmentPage(
  props: PageProps<"/student/assessments/[assessmentId]">,
) {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Assessment params={props.params} />
    </Suspense>
  );
}

async function Assessment({ params }: { params: Params }) {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  const { assessmentId } = await params;
  const page = await getAssessmentPage(student.id, assessmentId);
  if (!page) notFound();

  return (
    <>
      <title>{`Timed check: ${page.title}`}</title>
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/student" },
          { label: `Timed check: ${page.title}` },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Timed check: {page.title}</h1>
        {page.estimate ? (
          <p>
            <DraftBadge />
          </p>
        ) : null}
        {page.status === "in_progress" ? (
          <p className="text-slate-700">
            Like a test: no hints and no worked solutions. Save an answer to
            each question; you can change it until you finish. You see your
            results at the end.
          </p>
        ) : null}
      </header>
      {page.status === "in_progress" ? (
        // Only the public view crosses to the browser: no answers.
        <AssessmentSession
          assessmentId={page.id}
          questions={page.questions}
          answered={page.answered}
          endsAt={page.endsAt}
        />
      ) : (
        <>
          <AssessmentResults page={page} />
          <Link
            href="/student"
            className="inline-flex min-h-11 w-fit items-center rounded-lg bg-indigo-700 px-4 font-semibold text-white"
          >
            Back to your dashboard
          </Link>
        </>
      )}
    </>
  );
}
