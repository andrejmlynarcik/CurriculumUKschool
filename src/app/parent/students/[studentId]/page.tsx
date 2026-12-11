import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { DeleteStudentForm } from "@/components/parent/delete-student-form";
import { ResetPinForm } from "@/components/parent/reset-pin-form";
import { ExamReadinessList } from "@/components/progress/exam-readiness-list";
import { AchievementsPanel } from "@/components/gamification/achievements-panel";
import { AssessmentHistoryList } from "@/components/progress/assessment-history-list";
import { MasteryList } from "@/components/progress/mastery-list";
import {
  KnowledgeGapList,
  NextStepList,
} from "@/components/progress/next-steps";
import { RevisionList } from "@/components/progress/revision-list";
import { ProgressList } from "@/components/progress/progress-list";
import {
  getLearningOverview,
  getProgressOverview,
} from "@/infrastructure/assessment/progress-overview";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";

export const metadata: Metadata = { title: "Student details" };

/** How many recent answers the history shows. */
const historyShown = 30;

export default function ParentStudentPage({
  params,
}: PageProps<"/parent/students/[studentId]">) {
  return (
    <>
      <Link href="/parent" className="self-start underline">
        ← All students
      </Link>
      <Suspense
        fallback={
          <>
            <h1 className="text-3xl font-bold">Student details</h1>
            <p role="status">Loading…</p>
          </>
        }
      >
        <StudentDetails params={params} />
      </Suspense>
    </>
  );
}

async function StudentDetails({
  params,
}: {
  params: PageProps<"/parent/students/[studentId]">["params"];
}) {
  await requireRole("parent");
  const { studentId } = await params;
  // Access is proved before any progress is read.
  const { student } = await requireStudentAccess(studentId, "parent");
  const [
    progress,
    {
      mastery,
      revision,
      achievements,
      history,
      gaps,
      recommendations,
      readiness,
    },
  ] = await Promise.all([
    getProgressOverview(student.id),
    getLearningOverview(student.id, { historyLimit: historyShown }),
  ]);

  return (
    <>
      <h1 className="text-3xl font-bold">{student.displayName}</h1>
      <p className="text-slate-700">
        Username: {student.username} · Year {student.yearGroup}
      </p>

      <section
        aria-labelledby="next-steps-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="next-steps-heading" className="text-2xl font-semibold">
          Suggested next steps
        </h2>
        <p className="text-slate-700">
          Suggestions only, from {student.displayName}&apos;s answers so far.
        </p>
        <NextStepList steps={recommendations} />
      </section>

      <section aria-labelledby="gaps-heading" className="flex flex-col gap-4">
        <h2 id="gaps-heading" className="text-2xl font-semibold">
          Knowledge gaps
        </h2>
        <p className="text-slate-700">
          Objectives {student.displayName} has practised but is not secure in
          yet.
        </p>
        <KnowledgeGapList gaps={gaps} />
      </section>

      <section
        aria-labelledby="readiness-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="readiness-heading" className="text-2xl font-semibold">
          Exam readiness
        </h2>
        <p className="text-slate-700">
          Per topic, from {student.displayName}&apos;s answers. A topic is ready
          when every objective is at Confident or above, with no gaps and no
          revision due.
        </p>
        <ExamReadinessList topics={readiness} />
      </section>

      <section
        aria-labelledby="progress-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="progress-heading" className="text-2xl font-semibold">
          Progress
        </h2>
        <p className="text-slate-700">
          Practice questions answered correctly, and how many{" "}
          {student.displayName} answered without hints or a worked example.
        </p>
        <ProgressList
          rows={progress}
          linkLessons={false}
          emptyText={`${student.displayName} has not practised any lessons yet.`}
        />
      </section>

      <section
        aria-labelledby="mastery-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="mastery-heading" className="text-2xl font-semibold">
          Mastery
        </h2>
        <p className="text-slate-700">
          How well {student.displayName} knows each learning objective, from
          answers given without hints or a worked example.
        </p>
        <MasteryList rows={mastery} />
      </section>

      <section
        aria-labelledby="revision-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="revision-heading" className="text-2xl font-semibold">
          Revision due
        </h2>
        <p className="text-slate-700">
          Objectives to revisit, spaced further apart as {student.displayName}{" "}
          improves.
        </p>
        <RevisionList rows={revision} linkLessons={false} />
      </section>

      <section
        aria-labelledby="history-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="history-heading" className="text-2xl font-semibold">
          Recent answers
        </h2>
        <p className="text-slate-700">
          Each practice answer {student.displayName} gave, newest first, and how
          much help was used.
        </p>
        {history ? <AssessmentHistoryList history={history} /> : null}
      </section>

      <section
        aria-labelledby="achievements-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="achievements-heading" className="text-2xl font-semibold">
          Achievements
        </h2>
        <AchievementsPanel achievements={achievements} />
      </section>

      <section
        aria-labelledby="account-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="account-heading" className="text-2xl font-semibold">
          Account
        </h2>
        <ResetPinForm
          studentId={student.id}
          displayName={student.displayName}
        />
        <DeleteStudentForm
          studentId={student.id}
          username={student.username}
          displayName={student.displayName}
        />
      </section>
    </>
  );
}
