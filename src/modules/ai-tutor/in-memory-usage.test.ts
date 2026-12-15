import { describeAiUsageContract } from "../../../tests/contracts/ai-usage.contract";

import { createInMemoryAiUsage } from "./in-memory-usage";

describeAiUsageContract("In-memory", async () => createInMemoryAiUsage());
