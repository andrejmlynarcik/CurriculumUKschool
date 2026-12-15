import { describeAiTutorSettingsContract } from "../../../tests/contracts/ai-tutor-settings.contract";

import { createInMemoryAiTutorSettings } from "./in-memory-settings";

describeAiTutorSettingsContract("In-memory", async () =>
  createInMemoryAiTutorSettings(),
);
