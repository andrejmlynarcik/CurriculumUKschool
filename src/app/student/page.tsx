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
          <DashboardCard title="Your progress">
            See which topics you have mastered and what to revise next.
          </DashboardCard>
          <DashboardCard title="Achievements">
            Earn XP and badges as you learn.
          </DashboardCard>
        </DashboardGrid>
      </section>

      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/student/sign-in"
      />
    </>
  );
}
