# Data Model

Version: 0.1
Status: Implementation baseline (M1 task 10)

Firestore collections and the repositories that own them. Domain code uses
the repository interfaces in `src/modules/*/repositories.ts`; only
`src/infrastructure/repositories` touches Firestore (ARCHITECTURE.md
section 4).

## 1. Identity

| Collection           | Document ID                   | Fields                                                                 | Client reads (ADR-006)      |
| -------------------- | ----------------------------- | ---------------------------------------------------------------------- | --------------------------- |
| `studentProfiles`    | Student's Auth UID            | `username`, `displayName`, `yearGroup`, `createdAt`, `activeAt`        | The student; linked parents |
| `usernames`          | Lower-case username           | `studentId`                                                            | Never (server only)         |
| `parentStudentLinks` | `{parentUid}_{studentId}`     | `parentUid`, `studentId`, `createdAt`                                  | The parent in the link      |
| `studentCredentials` | Student ID                    | `pinHash`, `failedAttempts`, `lockedUntil`, `lockouts`, `updatedAt`    | Never (server only)         |
| `termsAcceptances`   | Parent's Auth UID             | `parentUid`, `version`, `acceptedAt`, `parentalResponsibility`         | Never (server only)         |
| `families`           | SHA-256 of the parent's email | `email`, `invitedAt`, `signedUp` (`uid`, `at`), `check` (`note`, `at`) | Never (server only)         |
| `rateLimits`         | `{bucket}_{clientKey}`        | `windowStart`, `count`, `expiresAt`                                    | Never (server only)         |

Rules:

- `termsAcceptances` records the version of the terms of use (`/terms`) a
  parent last agreed to, that they confirmed parental responsibility
  (ADR-026; missing means not asked yet), and the server's time. The
  server refuses to register a parent without both (`terms_required`,
  `responsibility_required`). When the version in
  `src/modules/identity/terms.ts` changes, or nothing is recorded, the
  parent dashboard asks them to agree (`POST /api/v1/parent/terms`).
- `families` holds the admin's invitations and checks (ADR-027). `check`
  null means the parent waits and can't add a child. Written at sign-up,
  by the admin (`/api/v1/admin/families`), or on the first dashboard
  visit of a parent from before ADR-027. Deleted with the parent, or by
  the daily job after 90 days unused (ADR-028).
- A student profile, its username reservation and its parent link are
  created in one transaction. Two students can never share a username.
- IDs contain only letters, digits and hyphens, so a link ID always splits
  into one parent and one student.
- `isLinked` checks the link document's fields as well as its ID.
- Timestamps are set by the server (`FieldValue.serverTimestamp()`).
- Personal data is limited to a username and display name. No surname,
  date of birth, school or email is stored for students.
- PIN hashes and sign-in throttling live in `studentCredentials`, which
  no client can read or write (ADR-008). PINs are never stored.
- PIN hashes are peppered with the server-only `PIN_PEPPER` secret
  (`scrypt-hmac$...`). Hashes made without a pepper (`scrypt$...`, the
  emulators) still verify.
- `rateLimits` counts requests per client to student sign-in and parent
  registration. The client key is an HMAC of the IP address, never the
  address itself. After `expiresAt` the daily retention job deletes old
  windows (ENVIRONMENTS section 12).
- Student Firebase Auth accounts use the student ID as UID and hold no
  email, name or other personal data.
- `activeAt` is when the student last signed in, or a linked parent
  chose to keep the account; the creation time until then, and for
  profiles saved before ADR-021. It drives retention (section 4).

## 2. Practice evidence

| Collection         | Document ID                | Fields                                                                                                                         | Client reads        |
| ------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| `practiceAttempts` | Generated                  | `studentId`, `questionId`, `questionVersion`, `objectiveId`, `result`, `support`, `at`                                         | Never (server only) |
| `questionProgress` | `{studentId}_{questionId}` | `studentId`, `questionId`, `objectiveId`, `attempts`, `bestCorrectSupport`, `hintsViewed`, `solutionViewed`, `lastPractisedAt` | Never (server only) |

Rules:

- Written only by the practice API (`/api/v1/practice/...`) for the
  signed-in student. The student ID comes from the session, never the
  request.
- Every marked answer is an attempt; unreadable answers ("five") are not
  recorded. Attempts keep the question's version (ARCHITECTURE.md
  section 7) and how much help was used (`independent`, `with_hints`,
  `after_worked_example`). The answer itself is not stored.
- `questionProgress` is a per-question summary, updated in the same
  transaction as the attempt, so dashboards read one small document per
  question practised.
- The help counted with an answer is decided by the server alone; the
  browser sends only the answer. Questions reach the browser without
  their hints, and each hint is sent by `POST .../hints` only after the
  server has raised `hintsViewed`. `solutionViewed` is set when the
  student asks to see the solution. Once either is set, every later
  correct answer to that question counts as with hints, or after a
  worked example. Summaries written before hints were tracked have no
  `hintsViewed` and read as 0.
- Students and linked parents see progress through server-rendered
  dashboards, after `requireStudentAccess`. There is no client read
  access, so the security rules did not change.
- This is evidence, not mastery or XP. Mastery per objective is
  computed from `practiceAttempts` when a dashboard is read (ADR-010),
  and so are each objective's revision date (ADR-011) and the
  student's XP and badges (ADR-014), knowledge gaps and suggested next
  steps (ADR-015); none of them is stored.
- A linked parent's student page also lists the latest 30 answers from
  `practiceAttempts`, newest first and grouped by London day, with
  each question's current prompt and the help used (M5). Nothing new
  is stored for it.
- The parent dashboard summarises each linked student from the same
  computed overview: progress per subject, knowledge gaps, revision due,
  last practice and the first suggested step (M5). Only students
  linked to the signed-in parent are read.

### Exam schedules (ADR-017)

| Collection      | Document ID   | Fields                                                                                                      | Client reads        |
| --------------- | ------------- | ----------------------------------------------------------------------------------------------------------- | ------------------- |
| `examSchedules` | Generated     | `studentId`, `subjectId`, `topicIds`, `date`, `name`, `createdBy` (`role`, `uid`), `createdAt`, `updatedAt` | Never (server only) |
| `examSettings`  | `{studentId}` | `studentId`, `studentMayEdit`, `extraTimePercent`, `extraTimeConsentAt`, `extraTimeAgreedAt`, `updatedAt`   | Never (server only) |

- Written only through the exam service
  (`src/modules/exam-preparation/exam-schedules.ts`), after
  `requireStudentAccess`. A linked parent may change any of the
  student's exams; the student only the ones they added, and only while
  `studentMayEdit` is on. Only a parent sets `studentMayEdit` and
  `extraTimePercent` (ADR-018); a missing document or field means off
  and none. Each setting is merged into the document, so changing one
  keeps the other. Extra time above 0 needs the parent's explicit
  consent; `extraTimeConsentAt` records when it was given, and is null
  with no extra time (ADR-021). `extraTimeAgreedAt` is when the student
  agreed to that amount (ADR-025); it is null, and normal time is used,
  until they do, and again after the amount changes.
- `date` is a London calendar date (`YYYY-MM-DD`), from today to 366
  days ahead; `name` is optional plain text, up to 60 characters; the
  subject and topics must exist in the catalogue. At most 20 upcoming
  exams per student.
- API: parents use `POST /api/v1/parent/students/{studentId}/exams`,
  `PATCH` and `DELETE .../exams/{examId}`, and
  `PUT .../exam-settings` (`{ studentMayEdit?, extraTimePercent?,
consent? }`, at least one of the first two; extra time above 0 needs
  `consent: true`, or it answers 400 `consent_required` and changes
  nothing; answers with the settings and `extraTimeConsentAt`); students use
  `POST /api/v1/student/exams`, `PATCH` and `DELETE .../exams/{examId}`,
  with their ID taken from the session. Unlinked or unknown students
  and other students' exams answer 404. Changes are limited to 60 an
  hour per client (`rateLimits.examChanges`).
- Shown on the parent's student page ("Exams", with "Past exams" for
  those more than 7 days past) and the student's dashboard ("Coming
  up"), each with days left and topic readiness (ADR-016).
- Reads use an equality query on `studentId`, so no composite index is
  needed.
- Deleted with the student (section 4).

### Timed assessments (ADR-018)

| Collection    | Document ID | Fields                                                                                                                                                                                            | Client reads        |
| ------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `assessments` | Generated   | `studentId`, `kind` (`topic_check`, `mock_exam`), `subjectId`, `topicIds`, `examId`, `questions` (`questionId`, `questionVersion`, `objectiveId`), `startedAt`, `endsAt`, `finishedAt`, `results` | Never (server only) |

- `results` maps each answered question ID to `{ result, answeredAt }`;
  the answer itself is never stored. At most 20 questions, so one small
  document per assessment.
- `endsAt` is set by the server at the start, from the question count
  and the student's extra time; `finishedAt` is null while in progress.
  At most one in progress per student.
- When an assessment ends, each answered question is also written to
  `practiceAttempts` with `support: "independent"` and a new optional
  field `assessmentId`. A missing `assessmentId` means ordinary
  practice, so existing attempts stay valid.
- `examSettings` has an optional `extraTimePercent` (0, 25 or 50;
  missing means 0), set only by a linked parent on the student page
  ("Extra time for …" under "Exams"), with their explicit consent
  (ADR-021). It applies to assessments started after it changes; the
  start request cannot set it. Extra time stored without a consent date
  (saved before ADR-021) reads as 0.
- Written only through the assessment service
  (`src/modules/exam-preparation/assessment-service.ts`) for the
  signed-in student. Results are saved, and an assessment finished, in
  transactions, so a late answer or a second finish changes nothing and
  evidence is recorded once.
- Reads use equality filters only (`studentId`, and `finishedAt` null
  for the one in progress), so no composite index is needed.
- API, students only, the student ID from the session:
  - `POST /api/v1/student/assessments` starts one: a topic check
    (`kind: "topic_check"`, `subjectId`, `topicId`) or a mock exam
    (`kind: "mock_exam"`, `examId`, one of the student's own exams
    dated today or later). 201, or 200 with the one in progress.
  - `PUT .../assessments/{id}/answers/{questionId}` with `{ response }`
    saves an answer: 204, 400 if it cannot be read, 409 once time is up.
  - `POST .../assessments/{id}/finish` ends it.
  - Another student's assessment answers 404. No response says whether
    an answer is right. Starts are limited to 20 an hour per client
    (`rateLimits.assessmentStarts`), answers and finishing to 300
    (`rateLimits.assessmentAnswers`).
- Pages: the student starts a timed check from a topic's revision page,
  or a mock exam from an upcoming exam under "Coming up"; takes it at
  `/student/assessments/{id}` (the timer only shows `endsAt`); and sees
  the results there once it ends. "Timed checks and mock exams" on the
  dashboard lists the latest 5. The parent's student page lists the
  latest 10 with their scores, without links: the questions and answers
  are only on the student's results page. An assessment whose time is
  up is finished when any of these pages reads it, before progress is
  read, so its answers count at once.
- Deleted with the student (section 4).

### Daily AI tutor usage (ADR-019)

| Collection | Document ID         | Fields                                   | Client reads        |
| ---------- | ------------------- | ---------------------------------------- | ------------------- |
| `aiUsage`  | `{studentId}_{day}` | `studentId`, `day`, `count`, `expiresAt` | Never (server only) |

- One counter per student per London calendar day (`YYYY-MM-DD`). Each
  AI request is counted in a transaction before it is sent; at 20 a day
  further requests are refused and not counted
  (`aiUsageRules` in `src/modules/ai-tutor/usage.ts`).
- Only the count is stored: never the student's answer, the prompt or
  the AI's reply.
- `expiresAt` is two days after the day ends; the daily retention
  job deletes the counter after it (ENVIRONMENTS section 12). The counters are also deleted with the student.

### AI tutor switch (ADR-019)

| Collection        | Document ID   | Fields                                                 | Client reads        |
| ----------------- | ------------- | ------------------------------------------------------ | ------------------- |
| `aiTutorSettings` | `{studentId}` | `studentId`, `tutorOn`, `studentAgreedAt`, `updatedAt` | Never (server only) |

- No document means off. Only a linked parent can change it
  (`PUT /api/v1/parent/students/{studentId}/ai-tutor`, `{ tutorOn }`),
  at most 60 changes an hour per client (`rateLimits.aiTutorSettings`).
- `studentAgreedAt` is when the student agreed
  (`PUT /api/v1/student/ai-tutor`, `{ agreed }`, ADR-025). A missing or
  null value means they haven't; turning the tutor off clears it.
- Nothing reaches an AI provider for a student while it is off, or
  before they agree.

## 3. Curriculum

| Collection                  | Document ID    | Fields                                                                          | Client reads        |
| --------------------------- | -------------- | ------------------------------------------------------------------------------- | ------------------- |
| `curriculum`                | `{kind}_{id}`  | `kind`, `id`, `version`, `data`, `body`, `topicId`, `contentHash`, `importedAt` | Never (server only) |
| `curriculum/{key}/versions` | Version number | The same fields, for every version ever imported                                | Never (server only) |

Rules:

- Written only by `npm run curriculum:import` (docs/CURRICULUM_FORMAT.md
  section 6). Kinds: `subject`, `topic`, `objective`, `lesson`,
  `question`.
- An archived version is created with `create()`, which fails if it
  already exists: earlier versions are never overwritten.
- `data` is the validated JSON as authored. Stored content is validated
  again when the app reads it, exactly like the Git copy.
- Practice attempts record the question's `version` (section 2).

## 4. Deleting a student

A linked parent deletes a student from the student's page, typing the
student's username to confirm (`DELETE /api/v1/parent/students/{id}`,
`deleteStudentAccount` in `src/modules/identity/student-accounts.ts`).
Everything about the student is removed:

1. The Firebase Auth account, so sign-in and open sessions stop at once.
2. Practice evidence: `practiceAttempts` and `questionProgress`, exam
   schedules: `examSchedules` and `examSettings`, and timed
   assessments: `assessments`, daily AI usage counts: `aiUsage`, and the AI tutor switch:
   `aiTutorSettings`.
3. In one transaction: `studentProfiles`, the `usernames` reservation
   (the username can be used again), `studentCredentials`, and every
   `parentStudentLinks` document for the student.

The parent link is deleted last: if a step fails, the parent can simply
try again. Nothing is kept or archived. Per-client rate-limit counters
are keyed by an HMAC of the IP address, not by student, and expire on
their own.

### Deleting inactive students (ADR-021)

A student who has not signed in for 12 months is deleted, exactly as
above, by the daily "Student retention" GitHub workflow
(`npm run student:retention`, `deleteInactiveStudents` in
`src/modules/identity/student-accounts.ts`; docs/ENVIRONMENTS.md
section 12). Only the student's own sign-ins count.

- From 11 months, each linked parent's dashboard shows "Accounts to be
  deleted", with the date, and a "Keep …'s account" button
  (`POST /api/v1/parent/students/{id}/keep` with `{}`) that sets
  `activeAt` to now: 12 more months.
- The job reads each student again just before deleting, so an account
  kept or used meanwhile survives. It deletes at most 200 a run and logs
  counts only, never names or IDs.
- Months are calendar months (`retention.ts`); a student is deleted
  only after the full 12 months, not on the day.

### Deleting a parent account

A parent deletes their own account from the parent dashboard
(`DELETE /api/v1/parent/account` with `{ idToken }`,
`deleteParentAccount` in `src/modules/identity/student-accounts.ts`).
They enter their email and password again; the browser signs in and
sends the fresh ID token, and the server checks it is for the same
account as the session and from the last 5 minutes
(`verifyRecentSignIn`). At most 10 attempts an hour per client
(`parentDeletions`).

Every student linked to the parent is deleted first, each exactly as
above. Today a student has exactly one parent. If a second parent can
ever be linked, this must change so that a student who still has
another parent is kept. Then the parent's `termsAcceptances` record is
deleted. The parent's own Firebase Auth account goes
last, so after a failure part-way the parent can sign in and try again.
The response clears the session cookie.

### Downloading a student's data

A linked parent can download everything held about a student from the
student's page, as one JSON file (UK GDPR right of access;
`POST /api/v1/parent/students/{id}/export` with `{}`,
`exportStudentAccountData` in `src/modules/identity/student-accounts.ts`).
POST, not GET, so the same-origin check applies. At most 10 downloads
an hour per client (`studentDataExports`).

The file (`format: "year8-student-export/1"`) holds the profile,
`questionProgress`, `practiceAttempts`, `examSchedules`, `examSettings`,
`assessments`, `aiTutorSettings` and the `aiUsage` counts for yesterday
and today. Each module adds its sections through an exporter registered
next to its eraser (`src/infrastructure/auth/index.ts`), so a new
student collection needs both. Left out, and said so in the file: the
PIN hash and sign-in lockouts (security data), and rate-limit counters
(per device, not per student).

## 5. Validation

Input is validated with Zod in the domain model
(`src/modules/identity/model.ts`). Documents read from Firestore are
validated again before use; a malformed document raises an error instead
of being trusted.

## 6. Security Rules

Every account carries a `role` custom claim (`parent` or `student`) set
only by the server (ADR-007). The rules require the matching role as well
as matching IDs.

`firestore.rules` enforces the "Client reads" column above. Every client
write is denied; the server writes with the Admin SDK. A parent's access
requires a link document whose ID and fields both name that parent and
student. Listing student profiles is never allowed, and link queries must
filter on the signed-in parent's UID.

Rules tests (`tests/integration/firestore-rules.test.ts`) sign in as
students, parents and signed-out users and run with
`npm run test:emulators`. A failing rules test blocks release.

## 7. Testing

`tests/contracts/` holds behaviour tests every implementation of an
interface must pass. They run against the in-memory implementation in
`npm test` and against Firestore in `npm run test:emulators`.

## 8. Still to come

- Mastery records, revision scheduling and XP (M4).
