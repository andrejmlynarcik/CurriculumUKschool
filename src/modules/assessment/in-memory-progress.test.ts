import { describePracticeProgressContract } from "../../../tests/contracts/practice-progress.contract";

import { createInMemoryPracticeProgress } from "./in-memory-progress";

describePracticeProgressContract("In-memory", async () =>
  createInMemoryPracticeProgress(),
);
