import type { CurriculumCatalog } from "@/modules/curriculum/catalog";

import {
  type AiAccessDeps,
  type AiAccessRefusal,
  beginAiRequest,
} from "./access";
import {
  type ExplainReply,
  explainMessages,
  lessonPlainText,
  parseExplain,
} from "./explain-another-way";
import type { ChatMessage, GatewayResult } from "./gateway";

export interface ExplainDeps extends AiAccessDeps {
  catalog: CurriculumCatalog;
  ask: (
    messages: readonly ChatMessage[],
    parse: (text: string) => ExplainReply | null,
  ) => Promise<GatewayResult<ExplainReply>>;
}

export type ExplainOutcome =
  | { ok: true; ai: ExplainReply | null; remaining: number }
  | { ok: false; error: "not_found" | AiAccessRefusal };

/**
 * "Explain it another way" for a lesson the student can open (ADR-019
 * step 3). It passes the same checks as every AI request
 * (`beginAiRequest`). It is not about a question, so it adds no
 * practice evidence, as reading the lesson adds none. `ai` is null when
 * no provider gave a reply that passed the checks; nothing is stored.
 */
export async function explainLesson(
  deps: ExplainDeps,
  studentId: string,
  lessonId: string,
): Promise<ExplainOutcome> {
  let found: { subject: string; title: string; objectives: string[] } | null =
    null;
  for (const subject of await deps.catalog.listSubjects()) {
    for (const topic of subject.topics) {
      const lesson = topic.lessons.find((l) => l.id === lessonId);
      if (lesson) {
        found = {
          subject: subject.name,
          title: lesson.title,
          objectives: lesson.objectives.map((o) => o.statement),
        };
      }
    }
  }
  const body = found ? await deps.catalog.getLessonBody(lessonId) : null;
  if (!found || !body) return { ok: false, error: "not_found" };

  const access = await beginAiRequest(deps, studentId);
  if (!access.ok) return access;

  const reply = await deps.ask(
    explainMessages({
      subject: found.subject,
      lessonTitle: found.title,
      objectives: found.objectives,
      lessonText: lessonPlainText(body),
    }),
    parseExplain,
  );
  return {
    ok: true,
    ai: reply.ok ? reply.value : null,
    remaining: access.remaining,
  };
}
