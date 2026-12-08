import type { Metadata } from "next";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import {
  DashboardCard,
  DashboardGrid,
} from "@/components/dashboard/dashboard-card";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { MasteryList } from "@/components/progress/mastery-list";
import { RevisionList } from "@/components/progress/revision-list";
import { ProgressList } from "@/components/progress/progress-list";
import {
  getMasteryAndRevision,
  getProgressOverview,
} from "@/infrastructure/assessment/progress-overview";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

export const metadata: Metadata = { title: "Student dashboard" };

export default function StudentDashboardPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Your dashboard</h1>
      <Suspense fallback={<p role="status">Checking your sign-in…</p>}>
        <StudentDashboard />
      </Suspense>
    </>
  );
}

async function StudentDashboard() {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  const [progress, { mastery, revision }] = await Promise.all([
    getProgressOverview(student.id),
    getMasteryAndRevision(student.id),
  ]);

  return (
    <>
      <p className="text-xl">Hi, {student.displayName}!</p>

      <section
        aria-labelledby="learning-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="learning-heading" className="text-2xl font-semibold">
          Your learning
        </h2>
        <DashboardGrid label="Your learning">
          <DashboardCard title="Learn" href="/student/learn">
            Start with Mathematics: Solving linear equations.
          </DashboardCard>
          <DashboardCard title="Practise">
            Quizzes that check what you have learned, with feedback.
          </DashboardCard>
          <DashboardCard title="Achievements">
            Earn XP and badges as you learn.
          </DashboardCard>
        </DashboardGrid>
      </section>

      <section
        aria-labelledby="progress-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="progress-heading" className="text-2xl font-semibold">
          Your progress
        </h2>
        <ProgressList
          rows={progress}
          linkLessons
          emptyText="Practise a lesson and your progress will show here."
        />
      </section>

      <section
        aria-labelledby="mastery-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="mastery-heading" className="text-2xl font-semibold">
          What you know
        </h2>
        <p className="text-slate-700">
          Answer questions without hints to move up, from Beginner to Mastered.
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
        <RevisionList rows={revision} linkLessons />
      </section>

      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/student/sign-in"
      />
    </>
  );
}
