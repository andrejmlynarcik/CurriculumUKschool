# Curriculum Content Format

Version: 1.0
Status: M1-07 baseline

Curriculum content is written as JSON and Markdown in `curriculum/`,
validated on every test run and in CI, and later imported into
Cloud Firestore with its version (ADR-002). The schemas live in
`src/modules/curriculum/schema.ts`.

## 1. Folder layout

```
curriculum/year-8/
  mathematics/
    subject.json              kind: "subject"
    algebra/
      topic.json              kind: "topic" (includes its learning objectives)
      questions.json          kind: "question-bank"
      lessons/
        one-step.json         kind: "lesson"
        one-step.md           lesson body (Markdown)
```

Each JSON file declares its `kind`. File names are free; IDs are what
other content refers to.

## 2. Identifiers

IDs are stable: once content is published, its ID is never reused or renamed.

| Item               | Format                         | Example        |
| ------------------ | ------------------------------ | -------------- |
| Subject, topic     | lower-case words with hyphens  | `mathematics`  |
| Learning objective | 2–5 capitals, hyphen, 3 digits | `ALG-003`      |
| Lesson             | objective ID + `-L` + 2 digits | `ALG-003-L01`  |
| Question           | objective ID + `-Q` + 3 digits | `ALG-003-Q001` |

A lesson ID starts with one of the objectives it teaches; a question ID
starts with the objective it assesses.

## 3. Lifecycle and review

Every objective, lesson and question has:

- `version`: whole number from 1. Increase it for every published change.
- `status`: `draft`, `in_review`, `approved`, `published` or `retired`.
- `origin`: `human` (default), `ai_generated` or `ai_assisted`.
- `review`: `{ "reviewedBy", "reviewedOn", "notes"? }`.

Rules enforced by the validator:

- `approved` and `published` content must have a `review` record.
  AI-generated content can therefore never become verified without review.
- An approved or published lesson or question must reference
  approved or published objectives.

## 4. Questions

| Field            | Notes                                                   |
| ---------------- | ------------------------------------------------------- |
| `objectiveId`    | The objective the question assesses                     |
| `difficulty`     | `core`, `apply` or `challenge`                          |
| `prompt`         | Question text                                           |
| `answer`         | One of the answer types below, marked deterministically |
| `explanation`    | Worked explanation shown after answering                |
| `hints`          | Up to 3 progressive hints                               |
| `misconceptions` | Misconceptions a wrong answer may indicate              |

Answer types:

- `multiple_choice`: `options` (2–6, no duplicates) and `correctOptionIndex`
- `numeric`: `value` and optional `tolerance`
- `equation_solution`: `variable` (one letter) and `value`, e.g. x = 5

More answer types (algebraic expressions, written answers with rubrics)
are added when the assessment module needs them.

## 5. Validation

Run `npm run curriculum:validate` (also part of `npm run check` and CI).
It fails on:

- invalid JSON or schema errors, including unknown fields (typos)
- duplicate IDs anywhere in the curriculum
- references to unknown subjects, topics or objectives
- unknown, self-referencing or circular prerequisites
- missing lesson Markdown files
- the review rules in section 3

It also reports coverage gaps (objectives without an approved lesson or
question) without failing, because content is added gradually.

## 6. Not yet implemented

- Import into Firestore with version archiving (after the Firebase
  Emulators are set up, M1 task 9).
- School-specific sequencing beyond the default topic `order`.
