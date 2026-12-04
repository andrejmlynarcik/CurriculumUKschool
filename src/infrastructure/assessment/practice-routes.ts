import { NextResponse, type NextRequest } from "next/server";

import { describeAnswer, markAnswer } from "@/modules/assessment/marking";
import {
  attemptRequestSchema,
  supportLevel,
} from "@/modules/assessment/practice";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";
import type { AuthGateway } from "@/modules/identity/session";

import {
  error,
  guarded,
  readJson,
  sessionUserFrom,
} from "../auth/route-handlers";

export interface PracticeRouteOptions {
  gateway: () => AuthGateway | null;
  catalog: () => CurriculumCatalog;
}

type Handler = (
  question: Question,
  request: NextRequest,
) => Promise<NextResponse>;

/**
 * Route handlers for /api/v1/practice/*. Students only; a question is
 * only found when it belongs to a lesson the student can open.
 */
export function createPracticeRoutes(options: PracticeRouteOptions) {
  const forStudent =
    (handle: Handler) => (request: NextRequest, questionId: string) =>
      guarded(request, options, true, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (!user) return error(401, "signed_out");
        if (user.role !== "student") return error(403, "forbidden");
        const question = await options.catalog().getQuestion(questionId);
        if (!question) return error(404, "not_found");
        return handle(question, request);
      });

  return {
    /**
     * POST /api/v1/practice/questions/{id}/attempts —
     * { response, hintsUsed, sawWorkedExample } → the mark. The worked
     * explanation is only included once the answer is correct.
     */
    attempt: forStudent(async (question, request) => {
      const parsed = attemptRequestSchema.safeParse(await readJson(request));
      if (!parsed.success) return error(400, "invalid_input");
      const { response, hintsUsed, sawWorkedExample } = parsed.data;
      const mark = markAnswer(question.answer, response);
      if (mark.status === "invalid") {
        return NextResponse.json({ result: "invalid", reason: mark.reason });
      }
      return NextResponse.json({
        result: mark.status,
        support: supportLevel({
          hintsUsed: Math.min(hintsUsed, question.hints.length),
          sawWorkedExample,
        }),
        ...(mark.status === "correct"
          ? { explanation: question.explanation }
          : {}),
      });
    }),

    /** POST /api/v1/practice/questions/{id}/solution — show me how. */
    solution: forStudent(async (question) =>
      NextResponse.json({
        answer: describeAnswer(question.answer),
        explanation: question.explanation,
      }),
    ),
  };
}
