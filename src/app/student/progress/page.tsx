import type { Metadata } from "next";
import { Suspense } from "react";

import { RecentAssessmentsList } from "@/components/assessment/recent-assessments-list";
import { AchievementsPanel } from "@/components/gamification/achievements-panel";
import { CollapsibleGroup } from "@/components/progress/collapsible-group";
import { ExamReadinessList } from "@/components/progress/exam-readiness-list";
import { groupBySubjectAndTopic } from "@/components/progress/group-rows";
import { MasteryList } from "@/components/progress/mastery-list";
import { ProgressList } from "@/components/progress/progress-list";
import { RevisionList } from "@/components/progress/revision-list";
import {
  getLearningOverview,
  getProgressOverview,
} from "@/infrastructure/assessment/progress-overview";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getRecentAssessments } from "@/infrastructure/exams/assessment-view";

export const metadata: Metadata = { title: "Progress" };

export default function StudentProgressPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Your progress</h1>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Progress />
      </Suspense>
    </>
  );
}

async function Progress() {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  // First: finishes any check whose time ran out (see the home page).
  const checks = await getRecentAssessments(student.id);
  const [lessons, { mastery, revision, achievements, readiness }] =
    await Promise.all([
      getProgressOverview(student.id),
      getLearningOverview(student.id),
    ]);
  const due = revision.filter((row) => row.revision.due).length;
  const ready = (rows: typeof readiness) =>
    `${rows.filter((row) => row.level === "ready").length} of ${rows.length} topics ready`;

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-8">
        <section
          aria-labelledby="mastery-heading"
          className="flex flex-col gap-3"
        >
          <h2 id="mastery-heading" className="text-xl font-semibold">
            What you know
          </h2>
          <p className="text-slate-700">
            Answer questions without hints to move up, from Beginner to
            Mastered.
          </p>
          <MasteryList rows={mastery} />
        </section>

        <div className="flex flex-col gap-3">
          <section aria-label="Revision due">
            <CollapsibleGroup
              level={2}
              title="Revision due"
              summary={due === 0 ? "Nothing due now" : `${due} due now`}
            >
              <RevisionList rows={revision} linkLessons />
            </CollapsibleGroup>
          </section>

          <section aria-label="Ready for tests?">
            <CollapsibleGroup
              level={2}
              title="Ready for tests?"
              summary={ready(readiness)}
            >
              <p className="text-slate-700">
                A topic is ready when every objective in it is at Confident or
                above, with no gaps and no revision due.
              </p>
              {groupBySubjectAndTopic(readiness).map((subject) => (
                <CollapsibleGroup
                  key={subject.subjectId}
                  level={3}
                  title={subject.subjectName}
                  summary={ready([...subject.rows])}
                >
                  <ExamReadinessList topics={subject.rows} reviseLinks />
                </CollapsibleGroup>
              ))}
            </CollapsibleGroup>
          </section>

          <section aria-label="Timed checks and mock exams">
            <CollapsibleGroup
              level={2}
              title="Timed checks and mock exams"
              summary={
                checks[0]
                  ? checks[0].inProgress
                    ? "One is running now"
                    : `Latest: ${checks[0].correct} out of ${checks[0].questions}`
                  : "None yet"
              }
            >
              <RecentAssessmentsList checks={checks} />
            </CollapsibleGroup>
          </section>

          <section aria-label="Lessons practised">
            <CollapsibleGroup
              level={2}
              title="Lessons practised"
              summary={`${lessons.filter((row) => row.progress.lastPractisedAt).length} of ${lessons.length} lessons`}
            >
              <ProgressList
                rows={lessons}
                linkLessons
                emptyText="Practise a lesson and your progress will show here."
              />
            </CollapsibleGroup>
          </section>
        </div>
      </div>

      <section
        aria-labelledby="achievements-heading"
        className="flex flex-col gap-3"
      >
        <h2 id="achievements-heading" className="text-xl font-semibold">
          Achievements
        </h2>
        <AchievementsPanel achievements={achievements} />
      </section>
    </div>
  );
}
