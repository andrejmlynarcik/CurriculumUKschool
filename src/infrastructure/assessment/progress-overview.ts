import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getPracticeProgress } from "@/infrastructure/repositories";
import { topicReadiness } from "@/modules/adaptive-learning/exam-readiness";
import {
  currentSubjectFirst,
  knowledgeGaps,
  recommendations,
} from "@/modules/adaptive-learning/recommendations";
import { revisionPlan } from "@/modules/adaptive-learning/revision";
import { assessAchievements, dayOf } from "@/modules/gamification/achievements";
import {
  buildAssessmentHistory,
  loadQuestionDetails,
  recentAttempts,
} from "@/modules/learning-analytics/assessment-history";
import { loadMasteryOverview } from "@/modules/learning-analytics/mastery-overview";
import { loadProgressOverview } from "@/modules/learning-analytics/progress-overview";
import { revisionInsights } from "@/modules/exam-preparation/revision-insights";
import { summariseStudent } from "@/modules/learning-analytics/student-summary";

import { getExamPlan } from "../exams/exam-plan";

/**
 * Practice progress for a student. Callers must first have proved access
 * with requireStudentAccess; the student ID is never taken on trust.
 */
export function getProgressOverview(studentId: string) {
  return loadProgressOverview(studentId, {
    catalog: getCurriculumCatalog(),
    progress: getPracticeProgress(),
  });
}

/**
 * The questions a student has answered correctly without help. Callers
 * must first use requireStudentAccess.
 */
export async function getQuestionsAnsweredOnOwn(studentId: string) {
  const records = await getPracticeProgress().listForStudent(studentId);
  return new Set(
    records
      .filter((record) => record.bestCorrectSupport === "independent")
      .map((record) => record.questionId),
  );
}

/** Mastery per objective. Callers must first use requireStudentAccess. */
export function getMasteryOverview(studentId: string) {
  return loadMasteryOverview(studentId, {
    catalog: getCurriculumCatalog(),
    progress: getPracticeProgress(),
  });
}

/**
 * Mastery per objective, when each practised one is due revision, XP
 * and badges, knowledge gaps, next steps and exam readiness per topic, all from one read of the
 * student's attempts. With `historyLimit`, also the most recent answers
 * (for parents). Callers must first use requireStudentAccess.
 */
export async function getLearningOverview(
  studentId: string,
  options: { historyLimit?: number } = {},
) {
  const catalog = getCurriculumCatalog();
  const progress = getPracticeProgress();
  const attempts = await progress.listAttemptsForStudent(studentId);
  const mastery = await loadMasteryOverview(studentId, {
    catalog,
    progress,
    attempts,
  });
  const now = new Date();
  const { historyLimit } = options;
  const history =
    historyLimit === undefined
      ? null
      : buildAssessmentHistory(
          attempts,
          await loadQuestionDetails(
            catalog,
            recentAttempts(attempts, historyLimit).map(
              (attempt) => attempt.questionId,
            ),
          ),
          historyLimit,
        );
  const revision = revisionPlan(mastery, now);
  const gaps = knowledgeGaps(mastery, attempts);
  const readiness = topicReadiness(
    mastery,
    new Set(gaps.map((gap) => gap.objective.objectiveId)),
    new Set(
      revision.filter((row) => row.revision.due).map((row) => row.objectiveId),
    ),
  );
  return {
    mastery,
    revision,
    gaps,
    readiness,
    recommendations: recommendations(
      currentSubjectFirst(mastery),
      gaps,
      revision,
    ),
    achievements: assessAchievements(
      attempts,
      mastery.map((row) => row.level),
      now,
    ),
    /** London days with practice, "2026-12-24". */
    practisedDays: new Set(attempts.map((attempt) => dayOf(attempt.at))),
    history,
  };
}

/**
 * A short summary of a student for a parent's dashboard (M5). Callers
 * must first have proved access: only students linked to the signed-in
 * parent, as listParentStudents returns them.
 */
/**
 * What the parent dashboard shows for one student: the learning summary
 * (M5) and the next exam's revision insight, if any (M7 step 4).
 */
export async function getStudentSummary(studentId: string) {
  const overview = await getLearningOverview(studentId);
  const plan = await getExamPlan(studentId, overview.readiness);
  return {
    ...summariseStudent(overview),
    nextExam:
      revisionInsights(plan.upcoming, overview.readiness, [])[0] ?? null,
  };
}
