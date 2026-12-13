import type { SupportLevel } from "./practice";

/**
 * Practice evidence (ARCHITECTURE.md sections 6 and 7). Every marked
 * answer is kept as an attempt, with the version of the question it
 * answered. A per-question summary makes dashboards cheap to read.
 *
 * This is evidence, not mastery: mastery decisions (M4) are made from
 * attempts later, and XP is kept elsewhere.
 */
export interface PracticeAttempt {
  studentId: string;
  questionId: string;
  /** Curriculum version references (ARCHITECTURE.md section 7). */
  questionVersion: number;
  objectiveId: string;
  result: "correct" | "incorrect";
  support: SupportLevel;
  /**
   * Set when the answer was given in a timed assessment (ADR-018).
   * Absent for ordinary practice.
   */
  assessmentId?: string;
  at: Date;
}

/** One student's record for one question. */
export interface QuestionProgress {
  studentId: string;
  questionId: string;
  objectiveId: string;
  attempts: number;
  /** The least help used in a correct answer; null until one. */
  bestCorrectSupport: SupportLevel | null;
  /**
   * How many of the question's hints the server has shown the student.
   * Once one has been shown, every later correct answer to the question
   * counts as with hints, whatever the browser reports.
   */
  hintsViewed: number;
  /**
   * Set by the server when the student asks to see the solution. Every
   * later correct answer to the question counts as after a worked
   * example, whatever the browser reports.
   */
  solutionViewed: boolean;
  lastPractisedAt: Date;
}

export interface QuestionRef {
  studentId: string;
  questionId: string;
  objectiveId: string;
}

const supportRank: Record<SupportLevel, number> = {
  independent: 0,
  with_hints: 1,
  after_worked_example: 2,
};

/** The level showing less help, e.g. independent over with_hints. */
export function lessHelp(
  a: SupportLevel | null,
  b: SupportLevel | null,
): SupportLevel | null {
  if (a === null) return b;
  if (b === null) return a;
  return supportRank[a] <= supportRank[b] ? a : b;
}

function empty(ref: QuestionRef, at: Date): QuestionProgress {
  return {
    studentId: ref.studentId,
    questionId: ref.questionId,
    objectiveId: ref.objectiveId,
    attempts: 0,
    bestCorrectSupport: null,
    hintsViewed: 0,
    solutionViewed: false,
    lastPractisedAt: at,
  };
}

export function applyAttempt(
  current: QuestionProgress | null,
  attempt: PracticeAttempt,
): QuestionProgress {
  const base = current ?? empty(attempt, attempt.at);
  return {
    ...base,
    objectiveId: attempt.objectiveId,
    attempts: base.attempts + 1,
    bestCorrectSupport:
      attempt.result === "correct"
        ? lessHelp(base.bestCorrectSupport, attempt.support)
        : base.bestCorrectSupport,
    lastPractisedAt: attempt.at,
  };
}

export function applySolutionViewed(
  current: QuestionProgress | null,
  ref: QuestionRef,
  at: Date,
): QuestionProgress {
  const base = current ?? empty(ref, at);
  return { ...base, solutionViewed: true, lastPractisedAt: at };
}

/** Records that the student has now seen `count` hints (never fewer). */
export function applyHintsViewed(
  current: QuestionProgress | null,
  ref: QuestionRef,
  count: number,
  at: Date,
): QuestionProgress {
  const base = current ?? empty(ref, at);
  return {
    ...base,
    hintsViewed: Math.max(base.hintsViewed, count),
    lastPractisedAt: at,
  };
}

/**
 * The help a student has had with a question so far, from the server's
 * own record (CLAUDE.md section 12).
 */
export function supportSoFar(record: QuestionProgress | null): SupportLevel {
  if (record?.solutionViewed) return "after_worked_example";
  return (record?.hintsViewed ?? 0) > 0 ? "with_hints" : "independent";
}

/**
 * Persistence port. Implementations: in memory (unit tests) and
 * Firestore (server). Both pass tests/contracts/practice-progress.
 */
export interface PracticeProgressRepository {
  /** Stores the attempt and updates the question's summary together. */
  recordAttempt(attempt: PracticeAttempt): Promise<QuestionProgress>;

  recordSolutionViewed(ref: QuestionRef, at: Date): Promise<QuestionProgress>;

  /** Raises the count of hints the student has seen; never lowers it. */
  recordHintsViewed(
    ref: QuestionRef,
    count: number,
    at: Date,
  ): Promise<QuestionProgress>;

  get(studentId: string, questionId: string): Promise<QuestionProgress | null>;

  listForStudent(studentId: string): Promise<QuestionProgress[]>;

  /** Every recorded attempt of the student, oldest first. */
  listAttemptsForStudent(studentId: string): Promise<PracticeAttempt[]>;

  /** Deletes every attempt and summary of the student. */
  deleteForStudent(studentId: string): Promise<void>;
}

/** How far a student has got with one lesson's practice questions. */
export interface LessonProgress {
  questionCount: number;
  /** Questions answered correctly at least once. */
  correct: number;
  /** Questions answered correctly without hints or a worked example. */
  independent: number;
  lastPractisedAt: Date | null;
}

export function summariseLesson(
  questionIds: readonly string[],
  progress: ReadonlyMap<string, QuestionProgress>,
): LessonProgress {
  let correct = 0;
  let independent = 0;
  let lastPractisedAt: Date | null = null;
  for (const id of questionIds) {
    const record = progress.get(id);
    if (!record) continue;
    if (record.bestCorrectSupport !== null) correct++;
    if (record.bestCorrectSupport === "independent") independent++;
    if (!lastPractisedAt || record.lastPractisedAt > lastPractisedAt) {
      lastPractisedAt = record.lastPractisedAt;
    }
  }
  return {
    questionCount: questionIds.length,
    correct,
    independent,
    lastPractisedAt,
  };
}
