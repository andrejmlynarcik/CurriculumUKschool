import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  familyCheckSchema,
  removeFamily,
  type FamilyPolicy,
  type FamilyRepository,
} from "@/modules/identity/families";
import { rateLimits } from "@/modules/identity/rate-limit";
import type { ParentStudentLinkRepository } from "@/modules/identity/repositories";
import type { AuthGateway } from "@/modules/identity/session";

import {
  error,
  guarded,
  limitClient,
  readJson,
  sessionUserFrom,
  type RateLimitOptions,
} from "./route-handlers";

export interface AdminRouteOptions extends RateLimitOptions {
  gateway: () => AuthGateway | null;
  families: () => FamilyRepository;
  links: () => ParentStudentLinkRepository;
  policy: () => FamilyPolicy;
  eraseParentData: () => readonly ((parentUid: string) => Promise<void>)[];
  /** Records that a change was made, without personal details. */
  log: (event: string) => void;
  now?: () => Date;
}

const removeInput = z.object({ email: z.string().max(254) }).strict();

/** Route handlers for the admin's families page (ADR-027). */
export function createAdminRoutes(options: AdminRouteOptions) {
  const asAdmin = (
    request: NextRequest,
    handle: (gateway: AuthGateway) => Promise<NextResponse>,
  ) =>
    guarded(request, options, true, async (gateway) => {
      const user = await sessionUserFrom(request, gateway);
      if (!user) return error(401, "signed_out");
      if (user.role !== "admin") return error(403, "forbidden");
      await limitClient(request, options, rateLimits.adminChanges);
      return handle(gateway);
    });

  return {
    /**
     * PUT /api/v1/admin/families — { email, note, checked: true }.
     * Records the check of a family, inviting a new address.
     */
    recordCheck: (request: NextRequest) =>
      asAdmin(request, async () => {
        const parsed = familyCheckSchema.safeParse(await readJson(request));
        if (!parsed.success) {
          return error(400, "invalid_input", {
            message: parsed.error.issues[0]?.message,
          });
        }
        const { email, note } = parsed.data;
        await options
          .families()
          .recordCheck(email, note, options.now?.() ?? new Date());
        options.log("admin.family_checked");
        return new NextResponse(null, { status: 204 });
      }),

    /**
     * DELETE /api/v1/admin/families — { email }. Withdraws an unused
     * invitation, or declines a waiting family and deletes its account.
     */
    remove: (request: NextRequest) =>
      asAdmin(request, async (gateway) => {
        const parsed = removeInput.safeParse(await readJson(request));
        if (!parsed.success) return error(400, "invalid_input");
        const result = await removeFamily(parsed.data.email, {
          gateway,
          families: options.families(),
          links: options.links(),
          policy: options.policy(),
          eraseParentData: options.eraseParentData(),
        });
        if (result === "not_found") return error(404, "not_found");
        if (result === "in_use") return error(409, "in_use");
        options.log(`admin.family_${result}`);
        return new NextResponse(null, { status: 204 });
      }),
  };
}
