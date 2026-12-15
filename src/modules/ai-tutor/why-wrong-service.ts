import { describeAnswer, markAnswer } from "@/modules/assessment/marking";
import type { AttemptRequest } from "@/modules/assessment/practice";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import type { Question } from "@/modules/curriculum/schema";
import {
  type AssessmentRepository,
  isOver,
} from "@/modules/exam-preparation/assessments";

import type { ChatMessage, GatewayResult } from "./gateway";
import type { AiTutorSettingsRepository } from "./settings";
import { aiUsageRules, type AiUsageRepository, usageDayOf } from "./usage";
import {
  parseWhyWrong,
  type WhyWrongInput,
  type WhyWrongReply,
  whyWrongMessages,
} from "./why-wrong";

export interface WhyWrongDeps {
  catalog: CurriculumCatalog;
  progress: PracticeProgressRepository;
  assessments: AssessmentRepository;
  usage: AiUsageRepository;
  settings: AiTutorSettingsRepository;
  /** Whether any approved provider has keys in this environment. */
  available: () => boolean;
  ask: (
    messages: readonly ChatMessage[],
    parse: (text: string) => WhyWrongReply | null,
  ) => Promise<GatewayResult<WhyWrongReply>>;
  now: Date;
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
      error:
        | "invalid"
        | "not_wrong"
        | "in_assessment"
        | "tutor_off"
        | "unavailable"
        | "daily_limit";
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

async function objectiveStatement(
  catalog: CurriculumCatalog,
  objectiveId: string,
): Promise<string> {
  for (const subject of await catalog.listSubjects()) {
    for (const topic of subject.topics) {
      for (const lesson of topic.lessons) {
        const found = lesson.objectives.find((o) => o.id === objectiveId);
        if (found) return found.statement;
      }
    }
  }
  return "";
}

/**
 * "Why is my answer wrong?" (ADR-019 step 2), for a student's wrong
 * practice answer. In order:
 * - the answer is marked again on the server and must be wrong;
 * - never while a timed check or mock exam is in progress (ADR-018);
 * - only when the parent has turned the AI tutor on;
 * - at most `aiUsageRules.dailyLimit` requests a day, counted before
 *   anything is sent;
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

  const running = await deps.assessments.findInProgress(studentId);
  if (running && !isOver(running, deps.now)) {
    return { ok: false, error: "in_assessment" };
  }
  if (!(await deps.settings.get(studentId)).tutorOn) {
    return { ok: false, error: "tutor_off" };
  }
  if (!deps.available()) return { ok: false, error: "unavailable" };

  const usage = await deps.usage.consume(
    studentId,
    usageDayOf(deps.now),
    aiUsageRules.dailyLimit,
  );
  if (!usage.allowed) return { ok: false, error: "daily_limit" };

  await deps.progress.recordSolutionViewed(
    { studentId, questionId: question.id, objectiveId: question.objectiveId },
    deps.now,
  );

  const input: WhyWrongInput = {
    objective: await objectiveStatement(deps.catalog, question.objectiveId),
    question: question.prompt,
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
    remaining: usage.remaining,
  };
}
