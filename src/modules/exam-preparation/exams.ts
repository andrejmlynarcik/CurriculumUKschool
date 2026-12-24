import { z } from "zod";

import { dayOf } from "@/modules/gamification/achievements";

import type { ExtraTimePercent } from "./assessments";

/**
 * Exam schedules (M7, ADR-017). A linked parent records a student's
 * upcoming exams; if the parent allows it, the student may add their
 * own. Only the subject, its topics, the date and an optional short name
 * are stored.
 */
export const examRules = {
  /** Longest optional name, in characters. */
  nameMaxLength: 60,
  /** Upcoming exams one student may have at once. */
  maxUpcoming: 20,
  /** Topics one exam may cover. */
  maxTopics: 30,
  /** Furthest ahead an exam may be, in days. */
  maxDaysAhead: 366,
  /** Days after its date that an exam is still shown as coming up. */
  shownDaysAfter: 7,
};

export type ExamAuthorRole = "parent" | "student";

export interface ExamAuthor {
  role: ExamAuthorRole;
  uid: string;
}

export interface ExamSchedule {
  id: string;
  studentId: string;
  subjectId: string;
  topicIds: readonly string[];
  /** London calendar date, "2027-03-15". */
  date: string;
  name: string | null;
  createdBy: ExamAuthor;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExamSettings {
  studentId: string;
  /** The parent lets the student add and change their own exams. */
  studentMayEdit: boolean;
  /**
   * Extra time in timed checks and mock exams, set by a parent
   * (ADR-018). 0 when never set.
   */
  extraTimePercent: ExtraTimePercent;
  /**
   * When the parent gave explicit consent to store the extra time: it
   * can reveal a special educational need, so it may be special
   * category data (UK GDPR Article 9; ADR-021). Null when there is no
   * extra time.
   */
  extraTimeConsentAt: Date | null;
  /**
   * When the student agreed to this amount of extra time (ADR-025).
   * Null until they do, and again whenever the parent changes it.
   */
  extraTimeAgreedAt: Date | null;
  updatedAt: Date | null;
}

/** The extra time to use: only what the student also agreed to. */
export function extraTimeInUse(settings: ExamSettings): ExtraTimePercent {
  return settings.extraTimeAgreedAt ? settings.extraTimePercent : 0;
}

export type NewExam = Omit<ExamSchedule, "id">;

export interface ExamChanges {
  subjectId: string;
  topicIds: readonly string[];
  date: string;
  name: string | null;
  updatedAt: Date;
}

/** Persistence for exams; server only (docs/DATA_MODEL.md). */
export interface ExamScheduleRepository {
  create(exam: NewExam): Promise<ExamSchedule>;
  /** Null when the exam does not exist or belongs to another student. */
  get(studentId: string, examId: string): Promise<ExamSchedule | null>;
  update(
    studentId: string,
    examId: string,
    changes: ExamChanges,
  ): Promise<ExamSchedule | null>;
  /** False when the exam does not exist or belongs to another student. */
  delete(studentId: string, examId: string): Promise<boolean>;
  /** All of a student's exams, soonest first. */
  listForStudent(studentId: string): Promise<ExamSchedule[]>;
  getSettings(studentId: string): Promise<ExamSettings>;
  /** Changes only this setting; the others are kept. */
  setStudentMayEdit(
    studentId: string,
    studentMayEdit: boolean,
    at: Date,
  ): Promise<ExamSettings>;
  /**
   * Changes only the extra time and its consent; the others are kept
   * (ADR-018, ADR-021). A different amount ends the student's agreement.
   */
  setExtraTime(
    studentId: string,
    extraTimePercent: ExtraTimePercent,
    consentAt: Date | null,
    at: Date,
  ): Promise<ExamSettings>;
  /**
   * Records or ends (null) the student's agreement to `percent` extra
   * time. Returns null, and changes nothing, when they agree to an amount
   * that is no longer the one set.
   */
  setExtraTimeAgreed(
    studentId: string,
    percent: ExtraTimePercent,
    agreedAt: Date | null,
    at: Date,
  ): Promise<ExamSettings | null>;
  /** Removes every exam and setting of the student. */
  deleteForStudent(studentId: string): Promise<void>;
}

export const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date like 2027-03-15")
  .refine((value) => {
    // Runs even when the format is wrong, so it must never throw.
    const date = new Date(`${value}T12:00:00Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
    );
  }, "must be a real date");

const contentId = z
  .string()
  .regex(/^[a-z0-9-]{1,100}$/, "must be a curriculum ID");

/** What a parent or student sends to add or change an exam. */
export const examInputSchema = z.object({
  subjectId: contentId,
  topicIds: z
    .array(contentId)
    .min(1, "choose at least one topic")
    .max(examRules.maxTopics)
    .refine((ids) => new Set(ids).size === ids.length, "topics repeat"),
  date: isoDay,
  name: z
    .string()
    .trim()
    // Plain text only: no control characters.
    .regex(/^[^\p{Cc}]*$/u, "must be plain text")
    .max(examRules.nameMaxLength)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
});

export type ExamInput = z.output<typeof examInputSchema>;

/** Today's London calendar date. */
export const londonDay = (now: Date) => dayOf(now);

/** Whole days from one calendar date to another. */
export function daysBetween(from: string, to: string): number {
  const ms =
    new Date(`${to}T12:00:00Z`).getTime() -
    new Date(`${from}T12:00:00Z`).getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

/** Still shown as coming up: from before its date to 7 days after. */
export function isUpcoming(exam: { date: string }, today: string): boolean {
  return daysBetween(today, exam.date) >= -examRules.shownDaysAfter;
}

export interface SubjectTopics {
  id: string;
  topics: readonly { id: string }[];
}

export type ExamProblem =
  | "unknown_subject"
  | "unknown_topic"
  | "date_in_past"
  | "date_too_far"
  | "too_many_exams";

/**
 * Checks an exam against the catalogue and the rules. Returns the first
 * problem, or null. `upcoming` counts the student's other upcoming
 * exams (not the one being changed).
 */
export function checkExam(
  input: ExamInput,
  context: {
    subjects: readonly SubjectTopics[];
    today: string;
    upcoming: number;
  },
): ExamProblem | null {
  const subject = context.subjects.find((s) => s.id === input.subjectId);
  if (!subject) return "unknown_subject";
  const topicIds = new Set(subject.topics.map((topic) => topic.id));
  if (!input.topicIds.every((id) => topicIds.has(id))) return "unknown_topic";
  const days = daysBetween(context.today, input.date);
  if (days < 0) return "date_in_past";
  if (days > examRules.maxDaysAhead) return "date_too_far";
  if (context.upcoming >= examRules.maxUpcoming) return "too_many_exams";
  return null;
}

export const examProblemMessages: Record<ExamProblem, string> = {
  unknown_subject: "Choose a subject from the list.",
  unknown_topic: "Choose topics from the chosen subject.",
  date_in_past: "Choose today or a later date.",
  date_too_far: "Choose a date within the next year.",
  too_many_exams: `There can be at most ${examRules.maxUpcoming} upcoming exams. Remove one first.`,
};
