import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { invalidAnswerMessages } from "@/modules/assessment/marking";
import { attemptRequestSchema } from "@/modules/assessment/practice";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import {
  finishAssessment,
  saveAnswer,
  startMockExam,
  startTopicCheck,
  type AssessmentDeps,
} from "@/modules/exam-preparation/assessment-service";
import type { AssessmentRepository } from "@/modules/exam-preparation/assessments";
import {
  extraTimeInUse,
  type ExamScheduleRepository,
} from "@/modules/exam-preparation/exams";
import { rateLimits, type RateLimitRule } from "@/modules/identity/rate-limit";
import type { AuthGateway } from "@/modules/identity/session";

import {
  error,
  guarded,
  limitClient,
  readJson,
  sessionUserFrom,
  type RateLimitOptions,
} from "../auth/route-handlers";

export interface AssessmentRouteOptions extends RateLimitOptions {
  gateway: () => AuthGateway | null;
  assessments: () => AssessmentRepository;
  exams: () => ExamScheduleRepository;
  progress: () => PracticeProgressRepository;
  catalog: () => CurriculumCatalog;
  now?: () => Date;
}

const contentId = z.string().regex(/^[a-z0-9-]{1,100}$/);

const startInput = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("topic_check"),
    subjectId: contentId,
    topicId: contentId,
  }),
  z.strictObject({
    kind: z.literal("mock_exam"),
    examId: z.string().regex(/^[A-Za-z0-9-]{1,64}$/),
  }),
]);

/**
 * Route handlers for timed assessments (ADR-018). Students only; the
 * student ID always comes from the session. Another student's
 * assessment, or a question not in it, answers 404. Results are never
 * returned here: the student sees them on the results page once the
 * assessment has ended.
 */
export function createAssessmentRoutes(options: AssessmentRouteOptions) {
  const deps = (): AssessmentDeps => ({
    assessments: options.assessments(),
    progress: options.progress(),
    catalog: options.catalog(),
    now: options.now,
  });

  /** The signed-in student's ID, or a response. */
  async function studentFor(
    request: NextRequest,
    gateway: AuthGateway,
    rule: RateLimitRule,
  ): Promise<{ studentId: string } | { response: NextResponse }> {
    const user = await sessionUserFrom(request, gateway);
    if (!user) return { response: error(401, "signed_out") };
    if (user.role !== "student") return { response: error(403, "forbidden") };
    await limitClient(request, options, rule);
    return { studentId: user.uid };
  }

  return {
    /**
     * POST /api/v1/student/assessments: { kind: "topic_check", subjectId,
     * topicId } or { kind: "mock_exam", examId } (the student's own exam).
     */
    start: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const who = await studentFor(
          request,
          gateway,
          rateLimits.assessmentStarts,
        );
        if ("response" in who) return who.response;
        const parsed = startInput.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const input = parsed.data;
        // Set by a parent (ADR-018) and agreed by the student (ADR-025);
        // never taken from the request.
        const extraTimePercent = extraTimeInUse(
          await options.exams().getSettings(who.studentId),
        );
        const started =
          input.kind === "topic_check"
            ? await startTopicCheck(
                deps(),
                who.studentId,
                input.subjectId,
                input.topicId,
                extraTimePercent,
              )
            : await startMockExam(
                { ...deps(), exams: options.exams() },
                who.studentId,
                input.examId,
                extraTimePercent,
              );
        if (!started.ok) return error(404, "not_found");
        return NextResponse.json(
          {
            assessment: {
              id: started.assessment.id,
              kind: started.assessment.kind,
              topicIds: started.assessment.topicIds,
            },
            resumed: started.resumed,
          },
          { status: started.resumed ? 200 : 201 },
        );
      }),

    /** PUT .../assessments/{id}/answers/{questionId}: { response }. */
    answer: (request: NextRequest, assessmentId: string, questionId: string) =>
      guarded(request, options, true, async (gateway) => {
        const who = await studentFor(
          request,
          gateway,
          rateLimits.assessmentAnswers,
        );
        if ("response" in who) return who.response;
        const parsed = attemptRequestSchema.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const saved = await saveAnswer(
          deps(),
          who.studentId,
          assessmentId,
          questionId,
          parsed.data.response,
        );
        if (saved.ok) return new NextResponse(null, { status: 204 });
        switch (saved.error) {
          case "invalid_answer":
            return error(400, "invalid_answer", {
              reason: saved.reason,
              message: invalidAnswerMessages[saved.reason],
            });
          case "time_up":
            return error(409, "time_up");
          case "not_found":
            return error(404, "not_found");
        }
      }),

    /** POST .../assessments/{id}/finish. Finishing twice is fine. */
    finish: (request: NextRequest, assessmentId: string) =>
      guarded(request, options, false, async (gateway) => {
        const who = await studentFor(
          request,
          gateway,
          rateLimits.assessmentAnswers,
        );
        if ("response" in who) return who.response;
        const finished = await finishAssessment(
          deps(),
          who.studentId,
          assessmentId,
        );
        if (!finished) return error(404, "not_found");
        return NextResponse.json({ assessment: { id: finished.id } });
      }),
  };
}
