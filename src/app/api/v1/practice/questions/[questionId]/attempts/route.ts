import type { NextRequest } from "next/server";

import { getPracticeRoutes } from "@/infrastructure/assessment";

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/practice/questions/[questionId]/attempts">,
) {
  const { questionId } = await params;
  return getPracticeRoutes().attempt(request, questionId);
}
