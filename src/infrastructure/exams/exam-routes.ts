import "server-only";
import { NextResponse, type NextRequest } from "next/server";

import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import {
  addExam,
  changeExam,
  removeExam,
  setExtraTime,
  setStudentMayEdit,
  type ExamDeps,
} from "@/modules/exam-preparation/exam-schedules";
import { assessmentRules } from "@/modules/exam-preparation/assessments";
import {
  examProblemMessages,
  type ExamAuthor,
  type ExamSchedule,
  type ExamScheduleRepository,
} from "@/modules/exam-preparation/exams";
import type { ParentStudentLinkRepository } from "@/modules/identity/repositories";
import { rateLimits } from "@/modules/identity/rate-limit";
import { canAccessStudent, type AuthGateway } from "@/modules/identity/session";
import { z } from "zod";

import {
  error,
  guarded,
  limitClient,
  readJson,
  sessionUserFrom,
  type RateLimitOptions,
} from "../auth/route-handlers";

export interface ExamRouteOptions extends RateLimitOptions {
  gateway: () => AuthGateway | null;
  links: () => ParentStudentLinkRepository;
  exams: () => ExamScheduleRepository;
  catalog: () => CurriculumCatalog;
  now?: () => Date;
}

/** What the browser gets back about an exam. */
function view(exam: ExamSchedule) {
  return {
    id: exam.id,
    subjectId: exam.subjectId,
    topicIds: exam.topicIds,
    date: exam.date,
    name: exam.name,
    addedBy: exam.createdBy.role,
  };
}

type Outcome =
  | { ok: true; exam?: ExamSchedule }
  | { ok: false; error: string; problem?: string | null; issues?: string[] };

function respond(outcome: Outcome, created = false): NextResponse {
  if (outcome.ok) {
    return outcome.exam
      ? NextResponse.json(
          { exam: view(outcome.exam) },
          { status: created ? 201 : 200 },
        )
      : new NextResponse(null, { status: 204 });
  }
  switch (outcome.error) {
    case "invalid":
      return error(400, "invalid_input", {
        ...(outcome.problem
          ? {
              problem: outcome.problem,
              message:
                examProblemMessages[
                  outcome.problem as keyof typeof examProblemMessages
                ],
            }
          : { message: "Check the subject, topics, date and name." }),
      });
    case "forbidden":
      return error(403, "forbidden");
    default:
      return error(404, "not_found");
  }
}

const settingsInput = z
  .object({
    studentMayEdit: z.boolean().optional(),
    extraTimePercent: z
      .union(assessmentRules.extraTimeOptions.map((n) => z.literal(n)))
      .optional(),
    // The parent's explicit consent to store extra time (ADR-021).
    consent: z.literal(true).optional(),
  })
  .strict()
  .refine(
    (input) =>
      input.studentMayEdit !== undefined ||
      input.extraTimePercent !== undefined,
  );

const agreementInput = z
  .object({
    agreed: z.boolean(),
    // The amount the student was shown, so they agree to that one only.
    extraTimePercent: z.union(
      assessmentRules.extraTimeOptions.map((n) => z.literal(n)),
    ),
  })
  .strict();

/**
 * Route handlers for exam schedules (ADR-017). Parents act for a linked
 * student named in the path; students act only for themselves, with the
 * ID taken from the session. Unlinked and unknown students look the
 * same (404), so nothing is revealed.
 */
export function createExamRoutes(options: ExamRouteOptions) {
  const deps = (): ExamDeps => ({
    exams: options.exams(),
    subjects: async () => options.catalog().listSubjects(),
    now: options.now,
  });

  /** The signed-in user and the student they act for, or a response. */
  async function actorFor(
    request: NextRequest,
    gateway: AuthGateway,
    role: "parent" | "student",
    studentId: string | null,
  ): Promise<
    { actor: ExamAuthor; studentId: string } | { response: NextResponse }
  > {
    const user = await sessionUserFrom(request, gateway);
    if (!user) return { response: error(401, "signed_out") };
    if (user.role !== role) return { response: error(403, "forbidden") };
    const target = role === "student" ? user.uid : studentId;
    if (!target || !(await canAccessStudent(user, target, options.links()))) {
      return { response: error(404, "not_found") };
    }
    await limitClient(request, options, rateLimits.examChanges);
    return { actor: { role, uid: user.uid }, studentId: target };
  }

  const handlers = (role: "parent" | "student") => ({
    add: (request: NextRequest, studentId: string | null) =>
      guarded(request, options, true, async (gateway) => {
        const who = await actorFor(request, gateway, role, studentId);
        if ("response" in who) return who.response;
        return respond(
          await addExam(
            deps(),
            who.actor,
            who.studentId,
            await readJson(request),
          ),
          true,
        );
      }),
    change: (request: NextRequest, studentId: string | null, examId: string) =>
      guarded(request, options, true, async (gateway) => {
        const who = await actorFor(request, gateway, role, studentId);
        if ("response" in who) return who.response;
        return respond(
          await changeExam(
            deps(),
            who.actor,
            who.studentId,
            examId,
            await readJson(request),
          ),
        );
      }),
    remove: (request: NextRequest, studentId: string | null, examId: string) =>
      guarded(request, options, false, async (gateway) => {
        const who = await actorFor(request, gateway, role, studentId);
        if ("response" in who) return who.response;
        return respond(
          await removeExam(deps(), who.actor, who.studentId, examId),
        );
      }),
  });

  const parent = handlers("parent");
  const student = handlers("student");

  return {
    /** POST /api/v1/parent/students/{studentId}/exams */
    parentAdd: (request: NextRequest, studentId: string) =>
      parent.add(request, studentId),
    /** PATCH /api/v1/parent/students/{studentId}/exams/{examId} */
    parentChange: (request: NextRequest, studentId: string, examId: string) =>
      parent.change(request, studentId, examId),
    /** DELETE /api/v1/parent/students/{studentId}/exams/{examId} */
    parentRemove: (request: NextRequest, studentId: string, examId: string) =>
      parent.remove(request, studentId, examId),

    /**
     * PUT /api/v1/parent/students/{studentId}/exam-settings —
     * { studentMayEdit?, extraTimePercent?, consent? }, at least one of
     * the first two. Extra time above 0 needs consent: true (ADR-021).
     */
    parentSettings: (request: NextRequest, studentId: string) =>
      guarded(request, options, true, async (gateway) => {
        const who = await actorFor(request, gateway, "parent", studentId);
        if ("response" in who) return who.response;
        const parsed = settingsInput.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const { studentMayEdit, extraTimePercent, consent } = parsed.data;
        if (
          extraTimePercent !== undefined &&
          extraTimePercent > 0 &&
          !consent
        ) {
          return error(400, "consent_required");
        }
        let result:
          | Awaited<ReturnType<typeof setStudentMayEdit>>
          | Awaited<ReturnType<typeof setExtraTime>>
          | undefined;
        if (studentMayEdit !== undefined) {
          result = await setStudentMayEdit(
            deps(),
            who.actor,
            who.studentId,
            studentMayEdit,
          );
          if (!result.ok) return error(403, "forbidden");
        }
        if (extraTimePercent !== undefined) {
          result = await setExtraTime(
            deps(),
            who.actor,
            who.studentId,
            extraTimePercent,
            consent,
          );
        }
        return result?.ok
          ? NextResponse.json({
              studentMayEdit: result.settings.studentMayEdit,
              extraTimePercent: result.settings.extraTimePercent,
              extraTimeConsentAt:
                result.settings.extraTimeConsentAt?.toISOString() ?? null,
            })
          : error(403, "forbidden");
      }),

    /**
     * PUT /api/v1/student/extra-time — { agreed, extraTimePercent }. The
     * signed-in student agrees to the extra time their parent set, or
     * stops using it (ADR-025). They can't choose an amount.
     */
    studentExtraTime: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const who = await actorFor(request, gateway, "student", null);
        if ("response" in who) return who.response;
        const parsed = agreementInput.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const { agreed, extraTimePercent } = parsed.data;
        const at = options.now?.() ?? new Date();
        const settings = await options
          .exams()
          .setExtraTimeAgreed(
            who.studentId,
            extraTimePercent,
            agreed ? at : null,
            at,
          );
        return settings
          ? NextResponse.json({ agreed: settings.extraTimeAgreedAt !== null })
          : error(409, "changed");
      }),

    /** POST /api/v1/student/exams */
    studentAdd: (request: NextRequest) => student.add(request, null),
    /** PATCH /api/v1/student/exams/{examId} */
    studentChange: (request: NextRequest, examId: string) =>
      student.change(request, null, examId),
    /** DELETE /api/v1/student/exams/{examId} */
    studentRemove: (request: NextRequest, examId: string) =>
      student.remove(request, null, examId),
  };
}
