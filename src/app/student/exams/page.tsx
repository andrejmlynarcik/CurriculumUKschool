import type { Metadata } from "next";
import { Suspense } from "react";

import { AddExamForm, ExamList } from "@/components/exams/exam-planner";
import { Breadcrumbs } from "@/components/learn/breadcrumbs";
import { getLearningOverview } from "@/infrastructure/assessment/progress-overview";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getRecentAssessments } from "@/infrastructure/exams/assessment-view";
import { getExamPlan } from "@/infrastructure/exams/exam-plan";
import { londonDay } from "@/modules/exam-preparation/exams";

export const metadata: Metadata = { title: "Tests and exams" };

const examsUrl = "/api/v1/student/exams";

export default function StudentExamsPage() {
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Home", href: "/student" },
          { label: "Tests and exams" },
        ]}
      />
      <h1 className="text-3xl font-bold">Tests and exams</h1>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Exams />
      </Suspense>
    </>
  );
}

async function Exams() {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  // First: finishes any check whose time ran out (see the home page).
  await getRecentAssessments(student.id);
  const { readiness } = await getLearningOverview(student.id);
  const plan = await getExamPlan(student.id, readiness);

  return (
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
  );
}
