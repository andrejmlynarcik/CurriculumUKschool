import { describeAssessmentsContract } from "../../../tests/contracts/assessments.contract";

import { createInMemoryAssessments } from "./in-memory-assessments";

describeAssessmentsContract("In-memory", async () =>
  createInMemoryAssessments(),
);
