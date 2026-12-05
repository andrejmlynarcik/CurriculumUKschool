import type { NextRequest } from "next/server";

import { getSessionRoutes } from "@/infrastructure/auth";

export function GET(request: NextRequest) {
  return getSessionRoutes().getSession(request);
}

export function POST(request: NextRequest) {
  return getSessionRoutes().createSession(request);
}

export function DELETE(request: NextRequest) {
  return getSessionRoutes().deleteSession(request);
}
