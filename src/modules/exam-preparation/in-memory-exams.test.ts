import { describeExamSchedulesContract } from "../../../tests/contracts/exam-schedules.contract";

import { createInMemoryExamSchedules } from "./in-memory-exams";

describeExamSchedulesContract("In-memory", async () =>
  createInMemoryExamSchedules(),
);
