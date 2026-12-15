import type { NextRequest } from "next/server";

import { getAiTutorRoutes } from "@/infrastructure/ai";

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/practice/questions/[questionId]/why-wrong">,
) {
  const { questionId } = await params;
  return getAiTutorRoutes().whyWrong(request, questionId);
}
