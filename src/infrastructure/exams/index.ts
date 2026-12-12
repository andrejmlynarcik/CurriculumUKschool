import "server-only";

import { getAuthGateway, rateLimitOptions } from "@/infrastructure/auth";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import {
  getExamSchedules,
  getIdentityRepositories,
} from "@/infrastructure/repositories";

import { createExamRoutes } from "./exam-routes";

export function getExamRoutes() {
  return createExamRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    links: () => getIdentityRepositories().parentStudentLinks,
    exams: getExamSchedules,
    catalog: getCurriculumCatalog,
  });
}
