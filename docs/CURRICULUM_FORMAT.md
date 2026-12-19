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
| `figure`         | Optional graph shown with the prompt (section 10)       |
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

## 6. Import into Firestore (ADR-002)

`npm run curriculum:import` validates this folder and stores each item
in Firestore (`src/modules/curriculum/import.ts`):

- Objectives, lessons (with their Markdown body) and questions keep
  their authored `version`. Changing anything in one, including a
  lesson's Markdown, needs a higher `version`; otherwise the import is
  refused.
- Subjects and topics have no `version` field: the import numbers them
  1, 2, 3… each time their content changes. A topic's version changes
  when objectives are added, removed or reordered, not when an
  objective's own content changes.
- Every imported version is archived and never overwritten.
- All or nothing: invalid content, an older version, or changed content
  without a new version stops the import before anything is written.
- Items removed from this folder stay in Firestore. To withdraw one,
  set its `status` to `retired` and increase its version.
- `--dry-run` shows what would be imported.

How to import into the test project: docs/ENVIRONMENTS.md section 11.

Not yet implemented: school-specific sequencing beyond the default topic
`order`.

## 7. Where content appears

Students browse content at `/student/learn` → subject → topic ("learning
world") → lessons (`src/modules/curriculum/catalog.ts`).

- Lessons are listed in objective order (`ALG-001-L01`, `ALG-002-L01`, …)
  under the topic of their first objective.
- Retired lessons never appear.
- Outside production, draft and in-review lessons appear with a
  "Draft: not reviewed yet" label so they can be tried out. In
  production only approved and published lessons appear; a topic or
  subject without any is hidden.
- With `CURRICULUM_SOURCE=firestore` the app serves the imported copy,
  otherwise this folder. Either way the content is validated first:
  invalid content is never served.
- Each lesson opens at `/student/learn/<subject>/<topic>/<lesson id>`,
  showing its objective statements, then its Markdown body, then links
  to the previous and next lesson.

## 8. Lesson Markdown

Lesson bodies use a small Markdown subset, rendered as plain React
elements (`src/modules/curriculum/lesson-markdown.ts`). Lesson files can
never inject HTML.

| Allowed                          | Example                            |
| -------------------------------- | ---------------------------------- |
| A first `# Title` line (dropped) | `# Two-step equations`             |
| Section headings                 | `## Watch out`, `### Tip`          |
| Paragraphs                       | text separated by blank lines      |
| Bulleted and numbered lists      | `- item`, `1. step`                |
| Tables with a header row         | `\| a \| b \|` then `\|---\|---\|` |
| Bold                             | `**variable**`                     |
| Maths and code                   | `` `3x + 5 = 20` ``                |
| Graphs (section 10)              | a ` ```graph ` block of JSON       |

Not allowed: links, images, HTML, quotes, other code blocks, italics, and
`#` or `####`+ headings in the body. `npm test` reports any of these
with a file and line number, and the app refuses to serve them.

## 9. Practice and marking

Each lesson with questions ends with "Practise this lesson"
(`/student/learn/<subject>/<topic>/<lesson id>/practice`). Students see
a lesson's questions for its objectives, from core to challenge, one at a
time. The rules for which questions appear are the same as for lessons:
never retired ones, and in production only approved or published ones.

Marking is deterministic and server-side (`src/modules/assessment`):

| Answer type         | Accepted student answers                      |
| ------------------- | --------------------------------------------- |
| `multiple_choice`   | the chosen option                             |
| `numeric`           | `14`, `-5`, `−5`, `2.5`, `5/2`, `£6`, `1,000` |
| `equation_solution` | the same numbers, alone or as `x = -5`        |

Empty or unreadable answers, and answers for a different letter, are not
marked: the student is asked to try again.

The browser never receives answers or explanations before marking
(`POST /api/v1/practice/questions/{id}/attempts`). The explanation comes
with a correct answer, or when the student asks "Show me how"
(`POST /api/v1/practice/questions/{id}/solution`). Each correct answer is
classed as independent, with hints, or after a worked example
(CLAUDE.md section 12). Attempts are not stored yet: that comes with
progress tracking.

A content test checks that every typed answer marks as correct when
entered as written in `describeAnswer` form, and the equation test checks
each stored solution against its prompt.

## 10. Graphs (ADR-020)

Lessons and questions can show a graph. Content describes the graph as
data, and the app draws it as SVG (`src/modules/curriculum/graph.ts` and
`src/components/curriculum/graph-figure.tsx`). Content never contains
SVG, HTML, images or URLs.

In a lesson, put the graph's JSON in a fenced block:

````markdown
```graph
{
  "kind": "coordinate",
  "description": "The line y = 2x - 1. It crosses the y-axis at -1.",
  "x": { "min": -3, "max": 3, "step": 1, "label": "x" },
  "y": { "min": -7, "max": 5, "step": 1, "label": "y" },
  "lines": [
    {
      "points": [{ "x": -3, "y": -7 }, { "x": 3, "y": 5 }],
      "label": "y = 2x - 1"
    }
  ]
}
```
````

In a question, put the same JSON in the `figure` field.

Two kinds:

- **`coordinate`**: axes `x` and `y` (`min`, `max`, `step`, optional
  `label`), up to 4 `lines` (each joins 2 to 20 `points` in order, with
  an optional `label`) and up to 60 marked `points` (each with an
  optional short `label`). Use it for straight-line graphs, real-life
  graphs and scatter graphs. Every point is written `{ "x": 2, "y": 3 }`,
  never `[2, 3]`: Firestore cannot store an array inside an array.
- **`bar`**: a `y` axis that starts at 0, up to 12 `bars` (`label` and
  `value`) and an optional `categoryLabel`.

Rules, checked by `npm test` and on import:

- Every graph has a **`description`** (up to 400 characters). Screen
  readers read it instead of the picture, and the AI tutor gets it
  instead of the data. It must give the same information as the picture.
  In a question, it must not give away the answer.
- Each axis has at most 40 steps, and every point lies inside the axes.
- A coordinate graph has at least one line or point.
