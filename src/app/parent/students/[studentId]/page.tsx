import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  DashboardCard,
  DashboardGrid,
} from "@/components/dashboard/dashboard-card";
import { DeleteStudentForm } from "@/components/parent/delete-student-form";
import { ResetPinForm } from "@/components/parent/reset-pin-form";
import { MasteryList } from "@/components/progress/mastery-list";
import { ProgressList } from "@/components/progress/progress-list";
import {
  getMasteryOverview,
  getProgressOverview,
} from "@/infrastructure/assessment/progress-overview";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";

export const metadata: Metadata = { title: "Student details" };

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
  const [progress, mastery] = await Promise.all([
    getProgressOverview(student.id),
    getMasteryOverview(student.id),
  ]);

  return (
    <>
      <h1 className="text-3xl font-bold">{student.displayName}</h1>
      <p className="text-slate-700">
        Username: {student.username} · Year {student.yearGroup}
      </p>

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
        <DashboardGrid label="Coming later">
          <DashboardCard title="Revision due">
            Topics to revisit, scheduled from recent results.
          </DashboardCard>
        </DashboardGrid>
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
