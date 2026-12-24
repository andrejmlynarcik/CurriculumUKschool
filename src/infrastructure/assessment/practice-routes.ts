import { NextResponse, type NextRequest } from "next/server";

import { describeAnswer, markAnswer } from "@/modules/assessment/marking";
import {
  attemptRequestSchema,
  hintRequestSchema,
} from "@/modules/assessment/practice";
import {
  supportSoFar,
  type PracticeProgressRepository,
} from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";
import {
  isOver,
  type AssessmentRepository,
} from "@/modules/exam-preparation/assessments";
import { rateLimits } from "@/modules/identity/rate-limit";
import type { AuthGateway } from "@/modules/identity/session";

import {
  error,
  guarded,
  limitClient,
  readJson,
  sessionUserFrom,
  type RateLimitOptions,
} from "../auth/route-handlers";

export interface PracticeRouteOptions extends RateLimitOptions {
  gateway: () => AuthGateway | null;
  catalog: () => CurriculumCatalog;
  progress: () => PracticeProgressRepository;
  assessments: () => AssessmentRepository;
  now?: () => Date;
}

type Handler = (
  question: Question,
  studentId: string,
  request: NextRequest,
) => Promise<NextResponse>;

/**
 * Route handlers for /api/v1/practice/*. Students only; a question is
 * only found when it belongs to a lesson the student can open. A question
 * in the student's running timed check gets no marks, hints or solution
 * here until the check ends (exam conditions, ADR-018).
 */
export function createPracticeRoutes(options: PracticeRouteOptions) {
  const now = () => options.now?.() ?? new Date();

  const forStudent =
    (handle: Handler) => (request: NextRequest, questionId: string) =>
      guarded(request, options, true, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (!user) return error(401, "signed_out");
        if (user.role !== "student") return error(403, "forbidden");
        await limitClient(request, options, rateLimits.practice);
        const question = await options.catalog().getQuestion(questionId);
        if (!question) return error(404, "not_found");
        const running = await options.assessments().findInProgress(user.uid);
        if (
          running &&
          !isOver(running, now()) &&
          running.questions.some((asked) => asked.questionId === question.id)
        ) {
          return error(409, "assessment_in_progress");
        }
        return handle(question, user.uid, request);
      });

  return {
    /**
     * POST /api/v1/practice/questions/{id}/attempts —
     * { response } → the mark. The worked explanation is only included
     * once the answer is correct. Every marked answer is recorded as
     * evidence; unreadable answers are not. The help counted with it is
     * what the server itself has shown: hints and the worked solution.
     */
    attempt: forStudent(async (question, studentId, request) => {
      const parsed = attemptRequestSchema.safeParse(await readJson(request));
      if (!parsed.success) return error(400, "invalid_input");
      const mark = markAnswer(question.answer, parsed.data.response);
      if (mark.status === "invalid") {
        return NextResponse.json({ result: "invalid", reason: mark.reason });
      }
      const progress = options.progress();
      const record = await progress.get(studentId, question.id);
      const support = supportSoFar(record);
      await progress.recordAttempt({
        studentId,
        questionId: question.id,
        questionVersion: question.version,
        objectiveId: question.objectiveId,
        result: mark.status,
        support,
        at: now(),
      });
      return NextResponse.json({
        result: mark.status,
        support,
        ...(mark.status === "correct"
          ? { explanation: question.explanation }
          : {}),
      });
    }),

    /**
     * POST /api/v1/practice/questions/{id}/hints — { index } → that hint.
     * Recorded first, so a hint is never shown without being counted.
     */
    hint: forStudent(async (question, studentId, request) => {
      const parsed = hintRequestSchema.safeParse(await readJson(request));
      if (!parsed.success) return error(400, "invalid_input");
      const { index } = parsed.data;
      const hint = question.hints[index];
      if (hint === undefined) return error(404, "not_found");
      await options.progress().recordHintsViewed(
        {
          studentId,
          questionId: question.id,
          objectiveId: question.objectiveId,
        },
        index + 1,
        now(),
      );
      return NextResponse.json({ hint });
    }),

    /** POST /api/v1/practice/questions/{id}/solution — show me how. */
    solution: forStudent(async (question, studentId) => {
      await options.progress().recordSolutionViewed(
        {
          studentId,
          questionId: question.id,
          objectiveId: question.objectiveId,
        },
        now(),
      );
      return NextResponse.json({
        answer: describeAnswer(question.answer),
        explanation: question.explanation,
      });
    }),
  };
}
