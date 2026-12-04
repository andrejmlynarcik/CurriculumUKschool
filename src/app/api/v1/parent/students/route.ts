import type { NextRequest } from "next/server";

import { getStudentRoutes } from "@/infrastructure/auth";

export function POST(request: NextRequest) {
  return getStudentRoutes().createStudent(request);
}
