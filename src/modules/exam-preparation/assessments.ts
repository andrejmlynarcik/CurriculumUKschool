/**
 * Timed assessments and mock exams (M7 step 3, ADR-018). Exam
 * conditions: no hints, no worked solutions, and results only at the
 * end. The server owns the clock and marks each answer when it is saved;
 * only the result is stored, never the answer.
 */
export const assessmentRules = {
  /** Questions in a topic check. */
  topicCheckQuestions: 10,
  /** Most questions in a mock exam. */
  mockExamQuestions: 20,
  /** Time allowed per question, before extra time. */
  secondsPerQuestion: 90,
  /** Answers saved this long after the end still count (the network). */
  graceSeconds: 30,
  /** Extra time a parent can give, as a percentage. */
  extraTimeOptions: [0, 25, 50] as const,
};

export type ExtraTimePercent =
  (typeof assessmentRules.extraTimeOptions)[number];

export type AssessmentKind = "topic_check" | "mock_exam";

export interface AssessmentQuestion {
  questionId: string;
  /** Curriculum version references (ARCHITECTURE.md section 7). */
  questionVersion: number;
  objectiveId: string;
}

export interface AssessmentResult {
  result: "correct" | "incorrect";
  answeredAt: Date;
}

export interface Assessment {
  id: string;
  studentId: string;
  kind: AssessmentKind;
  subjectId: string;
  topicIds: readonly string[];
  /** The scheduled exam a mock exam is for (ADR-017); null otherwise. */
  examId: string | null;
  questions: readonly AssessmentQuestion[];
  startedAt: Date;
  endsAt: Date;
  /** Null while in progress. */
  finishedAt: Date | null;
  /** By question ID: answered questions only. */
  results: Readonly<Record<string, AssessmentResult>>;
}

export type NewAssessment = Omit<Assessment, "id">;

export type SaveResultOutcome =
  "saved" | "not_found" | "not_in_assessment" | "finished" | "time_up";

/**
 * Persistence port. Implementations: in memory (unit tests) and
 * Firestore (server). Both pass tests/contracts/assessments.
 */
export interface AssessmentRepository {
  create(assessment: NewAssessment): Promise<Assessment>;

  /** The student's own assessment, or null (also for anyone else's). */
  get(studentId: string, assessmentId: string): Promise<Assessment | null>;

  /** The student's assessment with no `finishedAt`, if any. */
  findInProgress(studentId: string): Promise<Assessment | null>;

  /**
   * Saves (or replaces) the result for one question, atomically: only
   * while the assessment is unfinished and `at` is no later than
   * `latestAt`.
   */
  saveResult(
    studentId: string,
    assessmentId: string,
    questionId: string,
    result: AssessmentResult,
    latestAt: Date,
  ): Promise<SaveResultOutcome>;

  /**
   * Sets `finishedAt` if it is not set yet. `justFinished` is true only
   * for the call that set it, so evidence is recorded once.
   */
  finish(
    studentId: string,
    assessmentId: string,
    at: Date,
  ): Promise<{ assessment: Assessment; justFinished: boolean } | null>;

  /** The student's assessments, newest first. */
  listForStudent(studentId: string, limit: number): Promise<Assessment[]>;

  /** Deletes every assessment of the student. */
  deleteForStudent(studentId: string): Promise<void>;
}

/** Minutes allowed for `questionCount` questions, with extra time. */
export function minutesAllowed(
  questionCount: number,
  extraTimePercent: ExtraTimePercent = 0,
): number {
  const base = Math.ceil(
    (questionCount * assessmentRules.secondsPerQuestion) / 60,
  );
  return Math.ceil((base * (100 + extraTimePercent)) / 100);
}

/** The latest moment an answer is accepted. */
export function latestAnswerAt(assessment: Pick<Assessment, "endsAt">): Date {
  return new Date(
    assessment.endsAt.getTime() + assessmentRules.graceSeconds * 1000,
  );
}

/** True once time is up (grace included) or the student finished. */
export function isOver(
  assessment: Pick<Assessment, "endsAt" | "finishedAt">,
  now: Date,
): boolean {
  return assessment.finishedAt !== null || now > latestAnswerAt(assessment);
}

/**
 * The questions for an assessment, deterministically (ADR-018). The
 * objectives, in teaching order, each give one question in turn until
 * `count`, so every objective is covered before any gives a second.
 * Within an objective, questions not yet in one of the student's
 * assessments come first, then teaching order (core, apply, challenge).
 * The chosen questions are returned in teaching order.
 */
export function chooseQuestions<Q extends { id: string; objectiveId: string }>(
  questionsInTeachingOrder: readonly Q[],
  usedBefore: ReadonlySet<string>,
  count: number,
): Q[] {
  const position = new Map<string, number>();
  const byObjective = new Map<string, Q[]>();
  for (const question of questionsInTeachingOrder) {
    if (position.has(question.id)) continue;
    position.set(question.id, position.size);
    const list = byObjective.get(question.objectiveId) ?? [];
    list.push(question);
    byObjective.set(question.objectiveId, list);
  }
  const queues = [...byObjective.values()].map((list) => [
    ...list.filter((question) => !usedBefore.has(question.id)),
    ...list.filter((question) => usedBefore.has(question.id)),
  ]);

  const chosen: Q[] = [];
  for (let round = 0; chosen.length < count; round++) {
    let added = false;
    for (const queue of queues) {
      const question = queue[round];
      if (!question || chosen.length >= count) continue;
      chosen.push(question);
      added = true;
    }
    if (!added) break;
  }
  return chosen.sort(
    (a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0),
  );
}

export interface AssessmentScore {
  questions: number;
  answered: number;
  correct: number;
  /** Per objective, in the order the questions came. */
  byObjective: { objectiveId: string; questions: number; correct: number }[];
}

export function scoreAssessment(
  assessment: Pick<Assessment, "questions" | "results">,
): AssessmentScore {
  const byObjective = new Map<
    string,
    { objectiveId: string; questions: number; correct: number }
  >();
  let answered = 0;
  let correct = 0;
  for (const question of assessment.questions) {
    const row = byObjective.get(question.objectiveId) ?? {
      objectiveId: question.objectiveId,
      questions: 0,
      correct: 0,
    };
    row.questions++;
    const result = assessment.results[question.questionId];
    if (result) answered++;
    if (result?.result === "correct") {
      correct++;
      row.correct++;
    }
    byObjective.set(question.objectiveId, row);
  }
  return {
    questions: assessment.questions.length,
    answered,
    correct,
    byObjective: [...byObjective.values()],
  };
}
