import { markAnswer, type InvalidReason } from "@/modules/assessment/marking";
import type { StudentResponse } from "@/modules/assessment/marking";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";

import {
  assessmentRules,
  chooseQuestions,
  isOver,
  latestAnswerAt,
  minutesAllowed,
  type Assessment,
  type AssessmentRepository,
  type ExtraTimePercent,
} from "./assessments";

/**
 * Starting, answering and finishing timed assessments (ADR-018). Callers
 * pass the signed-in student's own ID, from the session; it is never
 * taken from the request.
 */
export interface AssessmentDeps {
  assessments: AssessmentRepository;
  progress: PracticeProgressRepository;
  catalog: Pick<
    CurriculumCatalog,
    "getTopic" | "getLessonQuestions" | "getQuestion"
  >;
  now?: () => Date;
}

/** How many earlier assessments are read to prefer unused questions. */
const recentAssessments = 50;

const nowOf = (deps: AssessmentDeps) => deps.now?.() ?? new Date();

export type StartResult =
  | { ok: true; assessment: Assessment; resumed: boolean }
  | { ok: false; error: "not_found" };

export type SaveAnswerResult =
  | { ok: true }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "time_up" }
  | { ok: false; error: "invalid_answer"; reason: InvalidReason };

/**
 * Ends the assessment, once, and records each answered question as
 * evidence without help (ADR-018), tagged with the assessment's ID.
 * An assessment past its time ends at `endsAt`.
 */
async function finishOnce(
  deps: AssessmentDeps,
  assessment: Assessment,
): Promise<Assessment> {
  const now = nowOf(deps);
  const at = now > assessment.endsAt ? assessment.endsAt : now;
  const finished = await deps.assessments.finish(
    assessment.studentId,
    assessment.id,
    at,
  );
  if (!finished) return assessment;
  if (finished.justFinished) {
    const done = finished.assessment;
    for (const question of done.questions) {
      const result = done.results[question.questionId];
      if (!result) continue;
      await deps.progress.recordAttempt({
        studentId: done.studentId,
        questionId: question.questionId,
        questionVersion: question.questionVersion,
        objectiveId: question.objectiveId,
        result: result.result,
        support: "independent",
        assessmentId: done.id,
        at: result.answeredAt,
      });
    }
  }
  return finished.assessment;
}

/** Finishes an assessment whose time is up; returns it as it now is. */
async function settle(
  deps: AssessmentDeps,
  assessment: Assessment,
): Promise<Assessment> {
  return assessment.finishedAt === null && isOver(assessment, nowOf(deps))
    ? finishOnce(deps, assessment)
    : assessment;
}

/**
 * Starts a topic check: `assessmentRules.topicCheckQuestions` questions
 * from one topic. A student has at most one assessment in progress: if
 * one is, it is returned instead (`resumed`).
 */
export async function startTopicCheck(
  deps: AssessmentDeps,
  studentId: string,
  subjectId: string,
  topicId: string,
  extraTimePercent: ExtraTimePercent = 0,
): Promise<StartResult> {
  const current = await deps.assessments.findInProgress(studentId);
  if (current) {
    const settled = await settle(deps, current);
    if (settled.finishedAt === null) {
      return { ok: true, assessment: settled, resumed: true };
    }
  }

  const topic = await deps.catalog.getTopic(subjectId, topicId);
  if (!topic) return { ok: false, error: "not_found" };
  const questions = (
    await Promise.all(
      topic.lessons.map((lesson) => deps.catalog.getLessonQuestions(lesson.id)),
    )
  ).flat();
  const earlier = await deps.assessments.listForStudent(
    studentId,
    recentAssessments,
  );
  const usedBefore = new Set(
    earlier.flatMap((a) => a.questions.map((q) => q.questionId)),
  );
  const chosen = chooseQuestions(
    questions,
    usedBefore,
    assessmentRules.topicCheckQuestions,
  );
  if (chosen.length === 0) return { ok: false, error: "not_found" };

  const startedAt = nowOf(deps);
  const minutes = minutesAllowed(chosen.length, extraTimePercent);
  const assessment = await deps.assessments.create({
    studentId,
    kind: "topic_check",
    subjectId,
    topicIds: [topicId],
    examId: null,
    questions: chosen.map((question) => ({
      questionId: question.id,
      questionVersion: question.version,
      objectiveId: question.objectiveId,
    })),
    startedAt,
    endsAt: new Date(startedAt.getTime() + minutes * 60_000),
    finishedAt: null,
    results: {},
  });
  return { ok: true, assessment, resumed: false };
}

/** The student's own assessment, finished first if its time is up. */
export async function getAssessment(
  deps: AssessmentDeps,
  studentId: string,
  assessmentId: string,
): Promise<Assessment | null> {
  const assessment = await deps.assessments.get(studentId, assessmentId);
  return assessment ? settle(deps, assessment) : null;
}

/**
 * Marks an answer and saves only its result, which is not returned until
 * the assessment ends. A later answer to the same question replaces it.
 * Unreadable answers are refused, as in practice, and nothing is saved.
 */
export async function saveAnswer(
  deps: AssessmentDeps,
  studentId: string,
  assessmentId: string,
  questionId: string,
  response: StudentResponse,
): Promise<SaveAnswerResult> {
  const assessment = await getAssessment(deps, studentId, assessmentId);
  const entry = assessment?.questions.find((q) => q.questionId === questionId);
  if (!assessment || !entry) return { ok: false, error: "not_found" };
  if (assessment.finishedAt !== null) return { ok: false, error: "time_up" };

  const question = await deps.catalog.getQuestion(questionId);
  if (!question) return { ok: false, error: "not_found" };
  const mark = markAnswer(question.answer, response);
  if (mark.status === "invalid") {
    return { ok: false, error: "invalid_answer", reason: mark.reason };
  }

  const outcome = await deps.assessments.saveResult(
    studentId,
    assessmentId,
    questionId,
    { result: mark.status, answeredAt: nowOf(deps) },
    latestAnswerAt(assessment),
  );
  switch (outcome) {
    case "saved":
      return { ok: true };
    case "finished":
    case "time_up":
      return { ok: false, error: "time_up" };
    case "not_found":
    case "not_in_assessment":
      return { ok: false, error: "not_found" };
  }
}

/** Ends the student's assessment now. Finishing twice changes nothing. */
export async function finishAssessment(
  deps: AssessmentDeps,
  studentId: string,
  assessmentId: string,
): Promise<Assessment | null> {
  const assessment = await deps.assessments.get(studentId, assessmentId);
  if (!assessment) return null;
  return assessment.finishedAt === null
    ? finishOnce(deps, assessment)
    : assessment;
}
