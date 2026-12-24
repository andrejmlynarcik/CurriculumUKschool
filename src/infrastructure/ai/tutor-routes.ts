import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import type { AskTutor } from "@/modules/ai-tutor/gateway";
import type { AiTutorSettingsRepository } from "@/modules/ai-tutor/settings";
import type { AiUsageRepository } from "@/modules/ai-tutor/usage";
import { explainLesson } from "@/modules/ai-tutor/explain-service";
import {
  explainWrongAnswer,
  type WhyWrongDeps,
} from "@/modules/ai-tutor/why-wrong-service";
import { attemptRequestSchema } from "@/modules/assessment/practice";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import type { AssessmentRepository } from "@/modules/exam-preparation/assessments";
import type { ParentStudentLinkRepository } from "@/modules/identity/repositories";
import { rateLimits } from "@/modules/identity/rate-limit";
import { canAccessStudent, type AuthGateway } from "@/modules/identity/session";

import {
  error,
  guarded,
  limitClient,
  readJson,
  sessionUserFrom,
  type RateLimitOptions,
} from "../auth/route-handlers";

export interface AiTutorRouteOptions extends RateLimitOptions {
  gateway: () => AuthGateway | null;
  links: () => ParentStudentLinkRepository;
  settings: () => AiTutorSettingsRepository;
  catalog: () => CurriculumCatalog;
  progress: () => PracticeProgressRepository;
  assessments: () => AssessmentRepository;
  usage: () => AiUsageRepository;
  available: WhyWrongDeps["available"];
  ask: AskTutor;
  now?: () => Date;
}

/** Status and code for each refusal of an AI tutor request. */
const aiErrors = {
  invalid: [400, "invalid_input"],
  not_wrong: [400, "not_wrong"],
  not_found: [404, "not_found"],
  in_assessment: [409, "assessment_in_progress"],
  tutor_off: [403, "ai_tutor_off"],
  not_agreed: [403, "ai_not_agreed"],
  unavailable: [503, "ai_unavailable"],
  daily_limit: [429, "ai_daily_limit"],
} as const;

const switchInput = z.object({ tutorOn: z.boolean() }).strict();
const agreementInput = z.object({ agreed: z.boolean() }).strict();
const emptyInput = z.object({}).strict();

/** Route handlers for the AI tutor (ADR-019). */
export function createAiTutorRoutes(options: AiTutorRouteOptions) {
  const now = options.now ?? (() => new Date());

  /** Deps shared by every AI tutor request. */
  const accessDeps = () => ({
    assessments: options.assessments(),
    usage: options.usage(),
    settings: options.settings(),
    available: options.available,
    now: now(),
  });

  return {
    /**
     * PUT /api/v1/parent/students/{studentId}/ai-tutor — { tutorOn }.
     * Only a parent linked to the student may change it.
     */
    parentSwitch: (request: NextRequest, studentId: string) =>
      guarded(request, options, true, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (!user) return error(401, "signed_out");
        if (user.role !== "parent") return error(403, "forbidden");
        if (!(await canAccessStudent(user, studentId, options.links()))) {
          return error(404, "not_found");
        }
        await limitClient(request, options, rateLimits.aiTutorSettings);
        const parsed = switchInput.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const settings = await options
          .settings()
          .setTutorOn(studentId, parsed.data.tutorOn, now());
        return NextResponse.json({ tutorOn: settings.tutorOn });
      }),

    /**
     * PUT /api/v1/student/ai-tutor — { agreed }. The signed-in student
     * agrees to the AI tutor, or stops (ADR-025). They can agree only
     * while their parent has it on.
     */
    studentAgreement: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (!user) return error(401, "signed_out");
        if (user.role !== "student") return error(403, "forbidden");
        await limitClient(request, options, rateLimits.aiTutorSettings);
        const parsed = agreementInput.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const at = now();
        const settings = await options
          .settings()
          .setStudentAgreed(user.uid, parsed.data.agreed ? at : null, at);
        return settings
          ? NextResponse.json({ agreed: settings.studentAgreedAt !== null })
          : error(409, "changed");
      }),

    /**
     * POST /api/v1/practice/questions/{questionId}/why-wrong —
     * { response } (as for attempts) → { answer, explanation, ai,
     * remaining }. Students only, for their own wrong answer.
     */
    whyWrong: (request: NextRequest, questionId: string) =>
      guarded(request, options, true, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (!user) return error(401, "signed_out");
        if (user.role !== "student") return error(403, "forbidden");
        const question = await options.catalog().getQuestion(questionId);
        if (!question) return error(404, "not_found");
        await limitClient(request, options, rateLimits.aiTutorRequests);
        const parsed = attemptRequestSchema.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const outcome = await explainWrongAnswer(
          {
            ...accessDeps(),
            catalog: options.catalog(),
            progress: options.progress(),
            ask: options.ask,
          },
          user.uid,
          question,
          parsed.data,
        );
        if (!outcome.ok) {
          const [status, code] = aiErrors[outcome.error];
          return error(status, code);
        }
        return NextResponse.json({
          answer: outcome.answer,
          explanation: outcome.explanation,
          ai: outcome.ai,
          remaining: outcome.remaining,
        });
      }),

    /**
     * POST /api/v1/learn/lessons/{lessonId}/explain — {} →
     * { ai, remaining }. Students only, for a lesson they can open.
     */
    explain: (request: NextRequest, lessonId: string) =>
      guarded(request, options, true, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (!user) return error(401, "signed_out");
        if (user.role !== "student") return error(403, "forbidden");
        await limitClient(request, options, rateLimits.aiTutorRequests);
        if (!emptyInput.safeParse(await readJson(request)).success) {
          return error(400, "invalid_input");
        }
        const outcome = await explainLesson(
          { ...accessDeps(), catalog: options.catalog(), ask: options.ask },
          user.uid,
          lessonId,
        );
        if (!outcome.ok) {
          const [status, code] = aiErrors[outcome.error];
          return error(status, code);
        }
        return NextResponse.json({
          ai: outcome.ai,
          remaining: outcome.remaining,
        });
      }),
  };
}
