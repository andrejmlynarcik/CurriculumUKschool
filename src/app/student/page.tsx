import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LinkRow } from "@/components/home/link-row";
import { NextStepCard } from "@/components/home/next-step-card";
import { WeekStrip } from "@/components/home/week-strip";
import { LineIcon } from "@/components/layout/line-icon";
import { ParentSees } from "@/components/student/parent-sees";
import {
  getLearningOverview,
  getProgressOverview,
} from "@/infrastructure/assessment/progress-overview";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getRecentAssessments } from "@/infrastructure/exams/assessment-view";
import { getExamPlan } from "@/infrastructure/exams/exam-plan";
import { daysLeftText } from "@/modules/exam-preparation/exam-overview";
import { examTitle } from "@/modules/exam-preparation/revision-insights";
import { weekStrip } from "@/modules/learning-analytics/week";

export const metadata: Metadata = { title: "Home" };

const examsShown = 2;

const examDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const clock = <path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2" />;

export default function StudentHomePage() {
  return (
    <Suspense
      fallback={
        <>
          <h1 className="text-3xl font-bold">Home</h1>
          <p role="status">Checking your sign-in…</p>
        </>
      }
    >
      <StudentHome />
    </Suspense>
  );
}

async function StudentHome() {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  // First: this finishes any check whose time ran out, recording its
  // answers, so the progress read next includes them.
  const checks = await getRecentAssessments(student.id);
  const [lessons, overview] = await Promise.all([
    getProgressOverview(student.id),
    getLearningOverview(student.id),
  ]);
  const plan = await getExamPlan(student.id, overview.readiness);

  const step = overview.recommendations[0];
  const running = checks.find((check) => check.inProgress);
  const streak = overview.achievements.currentStreak;
  const exams = plan.upcoming.filter((exam) => exam.daysLeft >= 0);
  // Not what the large card already suggests.
  const toRevise = overview.revision.filter(
    (row) =>
      row.revision.due && row.objectiveId !== step?.objective.objectiveId,
  );
  const days = weekStrip(
    new Date(),
    overview.practisedDays,
    new Set(plan.upcoming.map((exam) => exam.date)),
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Hi, {student.displayName}!</h1>
        {streak > 0 ? (
          <p className="flex min-h-11 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 font-semibold">
            <span className="text-orange-700">
              <LineIcon>
                <path d="M12 3c1 4 6 5 6 11a6 6 0 0 1-12 0c0-3 2-4 3-7 1 1 2 2 2 3 1-2 1-4 1-7z" />
              </LineIcon>
            </span>
            {streak} {streak === 1 ? "day" : "days in a row"}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          {running ? (
            <LinkRow
              href={`/student/assessments/${encodeURIComponent(running.id)}`}
              title="Your check is still running"
              icon={clock}
              iconLook="bg-amber-100 text-amber-900"
            >
              {running.title}. Go back to it.
            </LinkRow>
          ) : null}
          <section
            aria-labelledby="next-heading"
            className="flex flex-col gap-3"
          >
            <h2 id="next-heading" className="text-xl font-semibold">
              {overview.practisedDays.size > 0
                ? "Carry on learning"
                : "Start here"}
            </h2>
            <NextStepCard step={step} lessons={lessons} />
            {step ? (
              <Link
                href="/student/learn"
                className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4"
              >
                Or choose a subject yourself
              </Link>
            ) : null}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section
            aria-labelledby="week-heading"
            className="flex flex-col gap-3"
          >
            <h2 id="week-heading" className="text-xl font-semibold">
              Your week
            </h2>
            <WeekStrip days={days} />
          </section>

          <section
            aria-labelledby="coming-up-heading"
            className="flex flex-col gap-3"
          >
            <h2 id="coming-up-heading" className="text-xl font-semibold">
              Coming up
            </h2>
            <ul className="flex flex-col gap-2.5">
              {exams.slice(0, examsShown).map((exam) => (
                <li key={exam.id}>
                  <LinkRow
                    href="/student/exams"
                    title={examTitle(exam)}
                    icon={clock}
                    iconLook="bg-pink-100 text-pink-800"
                  >
                    {examDate.format(new Date(`${exam.date}T12:00:00Z`))},{" "}
                    {daysLeftText(exam.daysLeft)}
                  </LinkRow>
                </li>
              ))}
              {toRevise[0] ? (
                <li>
                  <LinkRow
                    href={`/student/learn/${toRevise[0].subjectId}/${toRevise[0].topicId}/${toRevise[0].lessonId}/practice`}
                    title="Time to revise"
                    icon={
                      <path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5" />
                    }
                    iconLook="bg-indigo-100 text-indigo-800"
                  >
                    {toRevise[0].lessonTitle}
                    {toRevise.length > 1
                      ? `, and ${toRevise.length - 1} more in Progress`
                      : null}
                  </LinkRow>
                </li>
              ) : null}
              <li>
                <LinkRow
                  href="/student/exams"
                  title="Tests and exams"
                  icon={<path d="M5 6h14v14H5zM5 10h14M9 3v4M15 3v4" />}
                  iconLook="bg-zinc-100 text-zinc-800"
                >
                  {exams.length === 0
                    ? "None planned yet"
                    : "See them all and try a mock exam"}
                </LinkRow>
              </li>
            </ul>
          </section>
        </div>
      </div>

      <div className="flex flex-col items-start gap-1 rounded-3xl border border-sky-300 bg-sky-50 p-4 text-slate-900">
        <ParentSees />
        <Link
          href="/student/me"
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
          Privacy and your choices
        </Link>
      </div>
    </>
  );
}
