// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  validateCurriculum,
  type RawCurriculumFile,
  type ValidateOptions,
} from "./validate";

const reviewed = { reviewedBy: "Product owner", reviewedOn: "2026-12-04" };

function validSet(): RawCurriculumFile[] {
  return [
    {
      path: "mathematics/subject.json",
      content: {
        kind: "subject",
        id: "mathematics",
        name: "Mathematics",
        keyStage: "KS3",
        yearGroup: 8,
      },
    },
    {
      path: "mathematics/algebra/topic.json",
      content: {
        kind: "topic",
        id: "algebra",
        subjectId: "mathematics",
        name: "Algebra",
        order: 1,
        objectives: [
          {
            id: "ALG-001",
            statement: "Understand variables and expressions.",
            version: 1,
            status: "approved",
            review: reviewed,
          },
          {
            id: "ALG-003",
            statement: "Solve one-step equations.",
            prerequisiteIds: ["ALG-001"],
            version: 1,
            status: "approved",
            review: reviewed,
          },
        ],
      },
    },
    {
      path: "mathematics/algebra/lessons/one-step.json",
      content: {
        kind: "lesson",
        id: "ALG-003-L01",
        title: "Solving one-step equations",
        objectiveIds: ["ALG-003"],
        contentFile: "one-step.md",
        estimatedMinutes: 15,
        version: 1,
        status: "approved",
        review: reviewed,
      },
    },
    {
      path: "mathematics/algebra/questions.json",
      content: {
        kind: "question-bank",
        topicId: "algebra",
        questions: [
          {
            id: "ALG-003-Q001",
            objectiveId: "ALG-003",
            difficulty: "core",
            prompt: "Solve x + 4 = 9",
            answer: { type: "equation_solution", variable: "x", value: 5 },
            explanation: "Subtract 4 from both sides: x = 9 - 4 = 5.",
            version: 1,
            status: "approved",
            review: reviewed,
          },
        ],
      },
    },
  ];
}

const allFilesExist: ValidateOptions = { fileExists: () => true };

function messages(
  files: RawCurriculumFile[],
  options: ValidateOptions = allFilesExist,
) {
  return validateCurriculum(files, options).errors.map(
    (e) => `${e.path}: ${e.message}`,
  );
}

/** Returns a copy of the valid set with one file's content changed. */
function withChange(
  path: string,
  change: (content: Record<string, unknown>) => void,
): RawCurriculumFile[] {
  return validSet().map((file) => {
    if (file.path !== path) return file;
    const content = structuredClone(file.content) as Record<string, unknown>;
    change(content);
    return { ...file, content };
  });
}

const TOPIC = "mathematics/algebra/topic.json";
const LESSON = "mathematics/algebra/lessons/one-step.json";
const QUESTIONS = "mathematics/algebra/questions.json";

type Obj = Record<string, unknown>;
const objectivesOf = (c: Obj) => c.objectives as Obj[];
const questionsOf = (c: Obj) => c.questions as Obj[];

describe("validateCurriculum", () => {
  it("accepts a consistent curriculum and counts its content", () => {
    const report = validateCurriculum(validSet(), allFilesExist);

    expect(report.errors).toEqual([]);
    expect(report.counts).toEqual({
      subjects: 1,
      topics: 1,
      objectives: 2,
      lessons: 1,
      questions: 1,
    });
  });

  it("reports objectives that lack approved lessons or questions", () => {
    const report = validateCurriculum(validSet(), allFilesExist);

    expect(report.coverageGaps).toEqual([
      {
        objectiveId: "ALG-001",
        missing: ["approved lesson", "approved question"],
      },
    ]);
  });

  it("reports files that are not valid JSON", () => {
    expect(
      messages([
        {
          path: "broken.json",
          content: undefined,
          parseError: "Unexpected token",
        },
      ]),
    ).toEqual(["broken.json: is not valid JSON: Unexpected token"]);
  });

  it("names the file and field for schema errors", () => {
    const result = messages(
      withChange(TOPIC, (c) => {
        objectivesOf(c)[0]!.id = "alg-1";
      }),
    );

    expect(result).toContain(
      `${TOPIC}: objectives.0.id must look like "ALG-003"`,
    );
  });

  it("rejects unknown fields to catch typos", () => {
    const result = messages(
      withChange(LESSON, (c) => {
        c.estimatedMinute = 10;
      }),
    );

    expect(result.some((m) => m.includes("estimatedMinute"))).toBe(true);
  });

  it("requires a review record before content can be approved", () => {
    const result = messages(
      withChange(QUESTIONS, (c) => {
        delete questionsOf(c)[0]!.review;
      }),
    );

    expect(result).toContain(
      `${QUESTIONS}: questions.0.review is required when status is "approved" (educational review gate)`,
    );
  });

  it("allows unreviewed AI-generated drafts", () => {
    const result = messages(
      withChange(QUESTIONS, (c) => {
        const question = questionsOf(c)[0]!;
        question.status = "draft";
        question.origin = "ai_generated";
        delete question.review;
      }),
    );

    expect(result).toEqual([]);
  });

  it("rejects a lesson without learning objectives", () => {
    const result = messages(
      withChange(LESSON, (c) => {
        c.objectiveIds = [];
      }),
    );

    expect(result).toContain(
      `${LESSON}: objectiveIds must reference at least one learning objective`,
    );
  });

  it("rejects references to unknown objectives, topics and subjects", () => {
    expect(
      messages(
        withChange(LESSON, (c) => {
          c.objectiveIds = ["ALG-003", "ALG-099"];
        }),
      ),
    ).toContain(
      `${LESSON}: lesson "ALG-003-L01" references unknown objective "ALG-099"`,
    );

    expect(
      messages(
        withChange(TOPIC, (c) => {
          c.subjectId = "maths";
        }),
      ),
    ).toContain(`${TOPIC}: topic "algebra" references unknown subject "maths"`);

    expect(
      messages(
        withChange(QUESTIONS, (c) => {
          c.topicId = "geometry";
        }),
      ),
    ).toContain(
      `${QUESTIONS}: question bank references unknown topic "geometry"`,
    );
  });

  it("rejects question ids that do not match their objective", () => {
    const result = messages(
      withChange(QUESTIONS, (c) => {
        questionsOf(c)[0]!.id = "ALG-001-Q001";
      }),
    );

    expect(result).toContain(
      `${QUESTIONS}: question id "ALG-001-Q001" must start with its objective id "ALG-003"`,
    );
  });

  it("rejects duplicate ids across files", () => {
    const files = validSet();
    files.push({
      path: "mathematics/algebra/more-questions.json",
      content: structuredClone(files[3]!.content),
    });

    expect(messages(files)).toContain(
      `mathematics/algebra/more-questions.json: question id "ALG-003-Q001" is already used in ${QUESTIONS}`,
    );
  });

  it("rejects approved content built on an unapproved objective", () => {
    const result = messages(
      withChange(TOPIC, (c) => {
        const objective = objectivesOf(c)[1]!;
        objective.status = "draft";
        delete objective.review;
      }),
    );

    expect(result).toEqual(
      expect.arrayContaining([
        `${LESSON}: lesson "ALG-003-L01" is approved but objective "ALG-003" is draft`,
        `${QUESTIONS}: question "ALG-003-Q001" is approved but objective "ALG-003" is draft`,
      ]),
    );
  });

  it("rejects unknown, self and circular prerequisites", () => {
    expect(
      messages(
        withChange(TOPIC, (c) => {
          objectivesOf(c)[0]!.prerequisiteIds = ["ALG-001"];
        }),
      ),
    ).toContain(`${TOPIC}: objective "ALG-001" lists itself as a prerequisite`);

    expect(
      messages(
        withChange(TOPIC, (c) => {
          objectivesOf(c)[0]!.prerequisiteIds = ["ALG-003"];
        }),
      ).some((m) => m.includes("prerequisite cycle")),
    ).toBe(true);
  });

  it("rejects a missing lesson content file", () => {
    const result = messages(validSet(), {
      fileExists: (path) => path !== "mathematics/algebra/lessons/one-step.md",
    });

    expect(result).toEqual([
      `${LESSON}: lesson "ALG-003-L01" content file "mathematics/algebra/lessons/one-step.md" does not exist`,
    ]);
  });

  it("rejects multiple-choice answers that point outside the options", () => {
    const result = messages(
      withChange(QUESTIONS, (c) => {
        questionsOf(c)[0]!.answer = {
          type: "multiple_choice",
          options: ["4", "5"],
          correctOptionIndex: 2,
        };
      }),
    );

    expect(result).toContain(
      `${QUESTIONS}: questions.0.answer.correctOptionIndex must point at one of the options`,
    );
  });
});
