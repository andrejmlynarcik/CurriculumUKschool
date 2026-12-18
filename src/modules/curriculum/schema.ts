import { z } from "zod";

import { graphSchema } from "./graph";

/**
 * Curriculum content schemas (docs/CURRICULUM_STRATEGY.md, ADR-002).
 *
 * Content is authored as JSON (and Markdown lesson bodies) in Git,
 * validated here, and later imported into Firestore with its version.
 */

// ---------- Identifiers ----------

/** Lower-case words joined by hyphens, e.g. "mathematics", "linear-equations". */
export const slugId = z
  .string()
  .regex(
    /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/,
    "must be lower-case words joined by hyphens",
  );

/** Learning objective, e.g. "ALG-003". Never reused or renamed once published. */
export const objectiveId = z
  .string()
  .regex(/^[A-Z]{2,5}-\d{3}$/, 'must look like "ALG-003"');

/** Lesson, e.g. "ALG-003-L01". */
export const lessonId = z
  .string()
  .regex(/^[A-Z]{2,5}-\d{3}-L\d{2}$/, 'must look like "ALG-003-L01"');

/** Question, e.g. "ALG-003-Q001". */
export const questionId = z
  .string()
  .regex(/^[A-Z]{2,5}-\d{3}-Q\d{3}$/, 'must look like "ALG-003-Q001"');

// ---------- Lifecycle (CURRICULUM_STRATEGY.md section 6) ----------

export const contentStatuses = [
  "draft",
  "in_review",
  "approved",
  "published",
  "retired",
] as const;
export type ContentStatus = (typeof contentStatuses)[number];

/** Statuses that count as verified content. */
export const verifiedStatuses: readonly ContentStatus[] = [
  "approved",
  "published",
];

export const contentOrigins = ["human", "ai_generated", "ai_assisted"] as const;

const isoDate = z.iso.date({ error: "must be a date like 2026-12-04" });

const review = z.object({
  reviewedBy: z.string().min(1),
  reviewedOn: isoDate,
  notes: z.string().optional(),
});

/** Fields every versioned content item carries. */
const versioned = {
  version: z.int().min(1, "must be 1 or higher"),
  status: z.enum(contentStatuses),
  origin: z.enum(contentOrigins).default("human"),
  review: review.optional(),
};

/** Approved or published content must record who reviewed it. */
function requireReviewWhenVerified<
  T extends { status: ContentStatus; review?: unknown },
>(item: T, ctx: z.RefinementCtx) {
  if (verifiedStatuses.includes(item.status) && !item.review) {
    ctx.addIssue({
      code: "custom",
      path: ["review"],
      message: `is required when status is "${item.status}" (educational review gate)`,
    });
  }
}

// ---------- Hierarchy ----------

export const subjectSchema = z.strictObject({
  kind: z.literal("subject"),
  id: slugId,
  name: z.string().min(1),
  keyStage: z.literal("KS3"),
  yearGroup: z.literal(8),
});

export const learningObjectiveSchema = z
  .strictObject({
    id: objectiveId,
    statement: z.string().min(10, "must describe a measurable outcome"),
    prerequisiteIds: z.array(objectiveId).default([]),
    masteryCriteria: z.string().min(10).optional(),
    ...versioned,
  })
  .superRefine(requireReviewWhenVerified);

export const topicSchema = z.strictObject({
  kind: z.literal("topic"),
  id: slugId,
  subjectId: slugId,
  name: z.string().min(1),
  /** Default teaching order; schools can re-sequence (PRD section 5). */
  order: z.int().min(1),
  objectives: z.array(learningObjectiveSchema).min(1),
});

export const lessonSchema = z
  .strictObject({
    kind: z.literal("lesson"),
    id: lessonId,
    title: z.string().min(1),
    objectiveIds: z
      .array(objectiveId)
      .min(1, "must reference at least one learning objective"),
    /** Markdown body, relative to this JSON file. */
    contentFile: z
      .string()
      .regex(/^[\w-]+\.md$/, 'must be a sibling Markdown file like "intro.md"'),
    estimatedMinutes: z.int().min(1).max(120),
    ...versioned,
  })
  .superRefine(requireReviewWhenVerified);

// ---------- Questions (CURRICULUM_STRATEGY.md sections 8-9) ----------

export const difficulties = ["core", "apply", "challenge"] as const;

const multipleChoiceAnswer = z
  .strictObject({
    type: z.literal("multiple_choice"),
    options: z.array(z.string().min(1)).min(2).max(6),
    correctOptionIndex: z.int().min(0),
  })
  .refine((a) => a.correctOptionIndex < a.options.length, {
    path: ["correctOptionIndex"],
    message: "must point at one of the options",
  })
  .refine((a) => new Set(a.options).size === a.options.length, {
    path: ["options"],
    message: "must not contain duplicates",
  });

const numericAnswer = z.strictObject({
  type: z.literal("numeric"),
  value: z.number().finite(),
  /** Accepted absolute difference; 0 means exact. */
  tolerance: z.number().min(0).default(0),
});

const equationSolutionAnswer = z.strictObject({
  type: z.literal("equation_solution"),
  variable: z.string().regex(/^[a-z]$/, "must be a single lower-case letter"),
  value: z.number().finite(),
});

export const questionAnswerSchema = z.discriminatedUnion("type", [
  multipleChoiceAnswer,
  numericAnswer,
  equationSolutionAnswer,
]);

export const questionSchema = z
  .strictObject({
    id: questionId,
    objectiveId,
    difficulty: z.enum(difficulties),
    prompt: z.string().min(1),
    /** A graph shown with the prompt (graph.ts). */
    figure: graphSchema.optional(),
    answer: questionAnswerSchema,
    /** Worked explanation shown after answering. */
    explanation: z.string().min(1),
    hints: z.array(z.string().min(1)).max(3).default([]),
    /** Names of misconceptions a wrong answer may indicate. */
    misconceptions: z.array(z.string().min(1)).default([]),
    ...versioned,
  })
  .superRefine(requireReviewWhenVerified);

export const questionBankSchema = z.strictObject({
  kind: z.literal("question-bank"),
  topicId: slugId,
  questions: z.array(questionSchema).min(1),
});

/** Any curriculum JSON file, identified by its "kind" field. */
export const curriculumFileSchema = z.discriminatedUnion("kind", [
  subjectSchema,
  topicSchema,
  lessonSchema,
  questionBankSchema,
]);

export type Subject = z.infer<typeof subjectSchema>;
export type Topic = z.infer<typeof topicSchema>;
export type LearningObjective = z.infer<typeof learningObjectiveSchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type Question = z.infer<typeof questionSchema>;
export type QuestionBank = z.infer<typeof questionBankSchema>;
export type CurriculumFile = z.infer<typeof curriculumFileSchema>;
