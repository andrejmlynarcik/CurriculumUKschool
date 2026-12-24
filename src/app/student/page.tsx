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
import { AddExamForm, ExamList } from "@/components/exams/exam-planner";
import { ExamReadinessList } from "@/components/progress/exam-readiness-list";
import { AchievementsPanel } from "@/components/gamification/achievements-panel";
import { MasteryList } from "@/components/progress/mastery-list";
import { RevisionList } from "@/components/progress/revision-list";
import { ProgressList } from "@/components/progress/progress-list";
import {
  getLearningOverview,
  getProgressOverview,
} from "@/infrastructure/assessment/progress-overview";
import { RecentAssessmentsList } from "@/components/assessment/recent-assessments-list";
import { getRecentAssessments } from "@/infrastructure/exams/assessment-view";
import { getExamPlan } from "@/infrastructure/exams/exam-plan";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";
import { getAiTutorSettings } from "@/infrastructure/repositories";
import { StudentChoices } from "@/components/student/student-choices";
import { londonDay } from "@/modules/exam-preparation/exams";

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
  // First: this finishes any check whose time ran out, recording its
  // answers, so the progress read next includes them.
  const checks = await getRecentAssessments(student.id);
  const [progress, { mastery, revision, achievements, readiness }] =
    await Promise.all([
      getProgressOverview(student.id),
      getLearningOverview(student.id),
    ]);

  const [plan, aiTutor] = await Promise.all([
    getExamPlan(student.id, readiness),
    getAiTutorSettings().get(student.id),
  ]);
  const examsUrl = "/api/v1/student/exams";

  return (
    <>
      <p className="text-xl">Hi, {student.displayName}!</p>
      {/* Children's code standard 11: say plainly that a parent can see. */}
      <p className="max-w-prose rounded-2xl border border-sky-300 bg-sky-50 p-4 text-slate-900">
        Your parent can see your progress (including when you used hints), your
        scores in timed checks and mock exams, and your exams. They can&apos;t
        see the answers you typed.
      </p>

      <StudentChoices
        aiTutor={{
          tutorOn: aiTutor.tutorOn,
          agreed: aiTutor.studentAgreedAt !== null,
        }}
        extraTime={{
          percent: plan.extraTimePercent,
          agreed: plan.extraTimeAgreed,
        }}
      />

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
        aria-labelledby="coming-up-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="coming-up-heading" className="text-2xl font-semibold">
          Coming up
        </h2>
        <ExamList
          exams={plan.upcoming}
          removeBase={examsUrl}
          mayRemove={plan.studentMayEdit ? "own" : "none"}
          showAddedBy={false}
          mockExams
          emptyText={
            plan.studentMayEdit
              ? "No exams yet. Add one below."
              : "No exams yet. Your parent can add them."
          }
        />
        {plan.studentMayEdit ? (
          <AddExamForm
            url={examsUrl}
            subjects={plan.subjects}
            today={londonDay(new Date())}
          />
        ) : null}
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
        <ExamReadinessList topics={readiness} reviseLinks />
      </section>

      <section
        aria-labelledby="timed-checks-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="timed-checks-heading" className="text-2xl font-semibold">
          Timed checks and mock exams
        </h2>
        <RecentAssessmentsList checks={checks} />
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
