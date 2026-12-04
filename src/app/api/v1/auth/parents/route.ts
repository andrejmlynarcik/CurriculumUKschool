import type { NextRequest } from "next/server";

import { getSessionRoutes } from "@/infrastructure/auth";

export function POST(request: NextRequest) {
  return getSessionRoutes().registerParent(request);
}
