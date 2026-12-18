import "server-only";

import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import {
  getAssessments,
  getPracticeProgress,
} from "@/infrastructure/repositories";
import { describeAnswer } from "@/modules/assessment/marking";
import { toPracticeQuestion } from "@/modules/assessment/practice";
import type { Question } from "@/modules/curriculum/schema";
import { getAssessment } from "@/modules/exam-preparation/assessment-service";
import {
  isOver,
  scoreAssessment,
  type Assessment,
} from "@/modules/exam-preparation/assessments";

const deps = () => {
  const catalog = getCurriculumCatalog();
  return {
    assessments: getAssessments(),
    progress: getPracticeProgress(),
    catalog,
  };
};

const reviewed = (question: Question) =>
  question.status === "approved" || question.status === "published";

const kindLabels: Record<Assessment["kind"], string> = {
  topic_check: "Timed check",
  mock_exam: "Mock exam",
};

/** "Timed check: Algebra" or "Mock exam: Algebra, Sequences". */
const titleOf = (assessment: Assessment, topicNames: readonly string[]) =>
  `${kindLabels[assessment.kind]}: ${topicNames.join(", ") || "topics removed"}`;

async function topicNames(assessment: Assessment) {
  const catalog = getCurriculumCatalog();
  const topics = await Promise.all(
    assessment.topicIds.map((id) => catalog.getTopic(assessment.subjectId, id)),
  );
  return {
    names: topics.flatMap((topic) => (topic ? [topic.name] : [])),
    statements: new Map(
      topics.flatMap((topic) =>
        (topic?.lessons ?? []).flatMap((lesson) =>
          lesson.objectives.map((o) => [o.id, o.statement] as const),
        ),
      ),
    ),
  };
}

/**
 * One of the student's assessments as the page shows it, finished first
 * if its time is up. While in progress: the questions without answers,
 * explanations or hints, which ones have an answer saved (not whether it
 * is right), and when time ends. Once finished: the results, with each
 * question's answer and worked solution. Callers must first use
 * requireStudentAccess; the student ID is never taken on trust.
 */
export async function getAssessmentPage(
  studentId: string,
  assessmentId: string,
) {
  const assessment = await getAssessment(deps(), studentId, assessmentId);
  if (!assessment) return null;
  const catalog = getCurriculumCatalog();
  const questions = await Promise.all(
    assessment.questions.map((entry) => catalog.getQuestion(entry.questionId)),
  );
  const { names, statements } = await topicNames(assessment);
  const title = titleOf(assessment, names);
  const estimate = questions.some((q) => !q || !reviewed(q));

  if (assessment.finishedAt === null) {
    return {
      status: "in_progress" as const,
      id: assessment.id,
      title,
      endsAt: assessment.endsAt.toISOString(),
      estimate,
      questions: questions.flatMap((question) =>
        question ? [{ ...toPracticeQuestion(question), hintCount: 0 }] : [],
      ),
      answered: Object.keys(assessment.results),
    };
  }

  const score = scoreAssessment(assessment);
  return {
    status: "finished" as const,
    id: assessment.id,
    title,
    estimate,
    score,
    minutesTaken: Math.max(
      1,
      Math.round(
        (assessment.finishedAt.getTime() - assessment.startedAt.getTime()) /
          60_000,
      ),
    ),
    byObjective: score.byObjective.map((row) => ({
      ...row,
      statement: statements.get(row.objectiveId) ?? row.objectiveId,
    })),
    questions: assessment.questions.map((entry, index) => {
      const question = questions[index];
      return {
        id: entry.questionId,
        prompt: question?.prompt ?? "This question is no longer available.",
        figure: question?.figure ?? null,
        result: assessment.results[entry.questionId]?.result ?? null,
        answer: question ? describeAnswer(question.answer) : null,
        explanation: question?.explanation ?? null,
      };
    }),
  };
}

export type AssessmentPage = NonNullable<
  Awaited<ReturnType<typeof getAssessmentPage>>
>;

/**
 * The student's most recent assessments, newest first, for the
 * dashboard. Callers must first use requireStudentAccess.
 */
export async function getRecentAssessments(studentId: string, limit = 5) {
  const listed = await getAssessments().listForStudent(studentId, limit);
  // One whose time is up is finished now, so its evidence is recorded.
  const list = await Promise.all(
    listed.map(async (assessment) =>
      assessment.finishedAt === null && isOver(assessment, new Date())
        ? ((await getAssessment(deps(), studentId, assessment.id)) ??
          assessment)
        : assessment,
    ),
  );
  return Promise.all(
    list.map(async (assessment) => {
      const { names } = await topicNames(assessment);
      const score = scoreAssessment(assessment);
      return {
        id: assessment.id,
        title: titleOf(assessment, names),
        startedAt: assessment.startedAt,
        inProgress: assessment.finishedAt === null,
        kind: assessment.kind,
        examId: assessment.examId,
        finishedAt: assessment.finishedAt,
        correct: score.correct,
        questions: score.questions,
      };
    }),
  );
}
