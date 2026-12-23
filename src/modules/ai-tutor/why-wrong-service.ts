import { describeAnswer, markAnswer } from "@/modules/assessment/marking";
import type { AttemptRequest } from "@/modules/assessment/practice";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";

import {
  type AiAccessDeps,
  type AiAccessRefusal,
  beginAiRequest,
} from "./access";
import type { ChatMessage, GatewayResult } from "./gateway";
import {
  parseWhyWrong,
  type WhyWrongInput,
  type WhyWrongReply,
  whyWrongMessages,
} from "./why-wrong";

export interface WhyWrongDeps extends AiAccessDeps {
  catalog: CurriculumCatalog;
  progress: PracticeProgressRepository;
  ask: (
    messages: readonly ChatMessage[],
    parse: (text: string) => WhyWrongReply | null,
  ) => Promise<GatewayResult<WhyWrongReply>>;
}

export type WhyWrongOutcome =
  | {
      ok: true;
      /** Always the verified solution; the AI reply only adds to it. */
      answer: string;
      explanation: string;
      /** Null when no provider gave a reply that passed the checks. */
      ai: WhyWrongReply | null;
      remaining: number;
    }
  | {
      ok: false;
      error: "invalid" | "not_wrong" | AiAccessRefusal;
    };

/** What the student answered, as text for the prompt. */
function answerText(question: Question, request: AttemptRequest): string {
  const { response } = request;
  if (response.type === "text") return response.text;
  return question.answer.type === "multiple_choice"
    ? (question.answer.options[response.optionIndex] ?? "")
    : "";
}

function correctNumber(question: Question): number | null {
  return question.answer.type === "multiple_choice"
    ? null
    : question.answer.value;
}

/** The objective's statement and its subject's name, from the catalog. */
async function objectiveContext(
  catalog: CurriculumCatalog,
  objectiveId: string,
): Promise<Pick<WhyWrongInput, "subject" | "objective">> {
  for (const subject of await catalog.listSubjects()) {
    for (const topic of subject.topics) {
      for (const lesson of topic.lessons) {
        const found = lesson.objectives.find((o) => o.id === objectiveId);
        if (found) return { subject: subject.name, objective: found.statement };
      }
    }
  }
  return { subject: "", objective: "" };
}

/**
 * "Why is my answer wrong?" (ADR-019 step 2), for a student's wrong
 * practice answer. In order:
 * - the answer is marked again on the server and must be wrong;
 * - the checks in `beginAiRequest`: no timed check in progress, the
 *   parent's switch on, a provider configured, and the daily limit;
 * - recorded as viewing the worked solution before any reply is shown,
 *   so it never counts as independent (ADR-010);
 * - the verified solution is always returned, and the AI reply is added
 *   only if it passes every check. Nothing is stored about the reply.
 */
export async function explainWrongAnswer(
  deps: WhyWrongDeps,
  studentId: string,
  question: Question,
  request: AttemptRequest,
): Promise<WhyWrongOutcome> {
  const mark = markAnswer(question.answer, request.response);
  if (mark.status === "invalid") return { ok: false, error: "invalid" };
  if (mark.status === "correct") return { ok: false, error: "not_wrong" };

  const access = await beginAiRequest(deps, studentId);
  if (!access.ok) return access;

  await deps.progress.recordSolutionViewed(
    { studentId, questionId: question.id, objectiveId: question.objectiveId },
    deps.now,
  );

  const input: WhyWrongInput = {
    ...(await objectiveContext(deps.catalog, question.objectiveId)),
    question: question.figure
      ? `${question.prompt} (Graph: ${question.figure.description})`
      : question.prompt,
    correctAnswer: describeAnswer(question.answer),
    correctNumber: correctNumber(question),
    explanation: question.explanation,
    studentAnswer: answerText(question, request),
  };
  const reply = await deps.ask(whyWrongMessages(input), (text) =>
    parseWhyWrong(text, input),
  );
  return {
    ok: true,
    answer: input.correctAnswer,
    explanation: question.explanation,
    ai: reply.ok ? reply.value : null,
    remaining: access.remaining,
  };
}
