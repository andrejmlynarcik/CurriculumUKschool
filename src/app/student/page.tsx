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
import { ExamReadinessList } from "@/components/progress/exam-readiness-list";
import { AchievementsPanel } from "@/components/gamification/achievements-panel";
import { MasteryList } from "@/components/progress/mastery-list";
import { RevisionList } from "@/components/progress/revision-list";
import { ProgressList } from "@/components/progress/progress-list";
import {
  getLearningOverview,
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
  const [progress, { mastery, revision, achievements, readiness }] =
    await Promise.all([
      getProgressOverview(student.id),
      getLearningOverview(student.id),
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
        aria-labelledby="readiness-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="readiness-heading" className="text-2xl font-semibold">
          Ready for tests?
        </h2>
        <p className="text-slate-700">
          A topic is ready when every objective in it is at Confident or above,
          with no gaps and no revision due.
        </p>
        <ExamReadinessList topics={readiness} />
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

      <section
        aria-labelledby="achievements-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="achievements-heading" className="text-2xl font-semibold">
          Achievements
        </h2>
        <AchievementsPanel achievements={achievements} />
      </section>

      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/student/sign-in"
      />
    </>
  );
}
