import type { ExtraTimePercent } from "./assessments";
import {
  checkExam,
  examInputSchema,
  isUpcoming,
  londonDay,
  type ExamAuthor,
  type ExamProblem,
  type ExamSchedule,
  type ExamScheduleRepository,
  type ExamSettings,
  type SubjectTopics,
} from "./exams";

/**
 * Adding, changing and removing exams (ADR-017). Callers must first
 * prove access with requireStudentAccess and pass the signed-in user as
 * `actor`; the student ID is never taken on trust.
 *
 * - A linked parent may do everything, and turns student editing on or
 *   off.
 * - A student may add exams only while their parent allows it, and may
 *   change or remove only exams they added themselves.
 */
export interface ExamDeps {
  exams: ExamScheduleRepository;
  subjects: () => Promise<readonly SubjectTopics[]>;
  now?: () => Date;
}

export type ExamResult =
  | { ok: true; exam: ExamSchedule }
  | {
      ok: false;
      error: "invalid";
      problem: ExamProblem | null;
      issues?: string[];
    }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "forbidden" };

async function studentMayEdit(deps: ExamDeps, studentId: string) {
  return (await deps.exams.getSettings(studentId)).studentMayEdit;
}

/** Whether `actor` may change or remove this exam. */
export function mayChange(
  actor: ExamAuthor,
  exam: ExamSchedule,
  settings: ExamSettings,
): boolean {
  if (actor.role === "parent") return true;
  return (
    settings.studentMayEdit &&
    exam.createdBy.role === "student" &&
    exam.createdBy.uid === actor.uid
  );
}

async function validate(
  deps: ExamDeps,
  studentId: string,
  input: unknown,
  ignoreExamId: string | null,
  now: Date,
) {
  const parsed = examInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: "invalid" as const,
      problem: null,
      issues: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "exam"}: ${issue.message}`,
      ),
    };
  }
  const today = londonDay(now);
  const existing = await deps.exams.listForStudent(studentId);
  const upcoming = existing.filter(
    (exam) => exam.id !== ignoreExamId && isUpcoming(exam, today),
  ).length;
  const problem = checkExam(parsed.data, {
    subjects: await deps.subjects(),
    today,
    upcoming,
  });
  if (problem) {
    return { ok: false as const, error: "invalid" as const, problem };
  }
  return { ok: true as const, input: parsed.data };
}

export async function addExam(
  deps: ExamDeps,
  actor: ExamAuthor,
  studentId: string,
  input: unknown,
): Promise<ExamResult> {
  if (actor.role === "student") {
    if (actor.uid !== studentId) return { ok: false, error: "forbidden" };
    if (!(await studentMayEdit(deps, studentId))) {
      return { ok: false, error: "forbidden" };
    }
  }
  const now = deps.now?.() ?? new Date();
  const checked = await validate(deps, studentId, input, null, now);
  if (!checked.ok) return checked;
  const exam = await deps.exams.create({
    studentId,
    ...checked.input,
    createdBy: actor,
    createdAt: now,
    updatedAt: now,
  });
  return { ok: true, exam };
}

export async function changeExam(
  deps: ExamDeps,
  actor: ExamAuthor,
  studentId: string,
  examId: string,
  input: unknown,
): Promise<ExamResult> {
  if (actor.role === "student" && actor.uid !== studentId) {
    return { ok: false, error: "forbidden" };
  }
  const exam = await deps.exams.get(studentId, examId);
  if (!exam) return { ok: false, error: "not_found" };
  if (!mayChange(actor, exam, await deps.exams.getSettings(studentId))) {
    return { ok: false, error: "forbidden" };
  }
  const now = deps.now?.() ?? new Date();
  const checked = await validate(deps, studentId, input, examId, now);
  if (!checked.ok) return checked;
  const updated = await deps.exams.update(studentId, examId, {
    ...checked.input,
    updatedAt: now,
  });
  return updated
    ? { ok: true, exam: updated }
    : { ok: false, error: "not_found" };
}

export async function removeExam(
  deps: ExamDeps,
  actor: ExamAuthor,
  studentId: string,
  examId: string,
): Promise<{ ok: true } | { ok: false; error: "not_found" | "forbidden" }> {
  if (actor.role === "student" && actor.uid !== studentId) {
    return { ok: false, error: "forbidden" };
  }
  const exam = await deps.exams.get(studentId, examId);
  if (!exam) return { ok: false, error: "not_found" };
  if (!mayChange(actor, exam, await deps.exams.getSettings(studentId))) {
    return { ok: false, error: "forbidden" };
  }
  return (await deps.exams.delete(studentId, examId))
    ? { ok: true }
    : { ok: false, error: "not_found" };
}

/** Only a linked parent may turn student editing on or off. */
export async function setStudentMayEdit(
  deps: ExamDeps,
  actor: ExamAuthor,
  studentId: string,
  studentMayEdit: boolean,
): Promise<
  { ok: true; settings: ExamSettings } | { ok: false; error: "forbidden" }
> {
  if (actor.role !== "parent") return { ok: false, error: "forbidden" };
  const settings = await deps.exams.setStudentMayEdit(
    studentId,
    studentMayEdit,
    deps.now?.() ?? new Date(),
  );
  return { ok: true, settings };
}

/**
 * Sets the extra time on the student's timed checks and mock exams
 * (ADR-018). Only a parent may: it is an access arrangement, not a
 * student preference. Extra time can reveal a special educational
 * need, so it is stored only with the parent's explicit consent
 * (ADR-021). Choosing no extra time withdraws the consent and removes
 * the setting.
 */
export async function setExtraTime(
  deps: ExamDeps,
  actor: ExamAuthor,
  studentId: string,
  extraTimePercent: ExtraTimePercent,
  consent = false,
): Promise<
  | { ok: true; settings: ExamSettings }
  | { ok: false; error: "forbidden" | "consent_required" }
> {
  if (actor.role !== "parent") return { ok: false, error: "forbidden" };
  if (extraTimePercent > 0 && !consent) {
    return { ok: false, error: "consent_required" };
  }
  const now = deps.now?.() ?? new Date();
  const settings = await deps.exams.setExtraTime(
    studentId,
    extraTimePercent,
    extraTimePercent > 0 ? now : null,
    now,
  );
  return { ok: true, settings };
}
