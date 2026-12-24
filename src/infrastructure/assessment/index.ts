import "server-only";

import { getAuthGateway, rateLimitOptions } from "@/infrastructure/auth";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import {
  getAssessments,
  getPracticeProgress,
} from "@/infrastructure/repositories";

import { createPracticeRoutes } from "./practice-routes";

export function getPracticeRoutes() {
  return createPracticeRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    catalog: getCurriculumCatalog,
    progress: getPracticeProgress,
    assessments: getAssessments,
  });
}
