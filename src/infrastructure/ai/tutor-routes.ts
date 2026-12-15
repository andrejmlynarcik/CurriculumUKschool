import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import type { AiTutorSettingsRepository } from "@/modules/ai-tutor/settings";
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
  now?: () => Date;
}

const switchInput = z.object({ tutorOn: z.boolean() }).strict();

/** Route handlers for the AI tutor (ADR-019). */
export function createAiTutorRoutes(options: AiTutorRouteOptions) {
  const now = options.now ?? (() => new Date());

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
  };
}
