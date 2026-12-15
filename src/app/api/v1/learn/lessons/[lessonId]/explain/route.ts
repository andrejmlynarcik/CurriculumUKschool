import type { NextRequest } from "next/server";

import { getAiTutorRoutes } from "@/infrastructure/ai";

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/learn/lessons/[lessonId]/explain">,
) {
  const { lessonId } = await params;
  return getAiTutorRoutes().explain(request, lessonId);
}
