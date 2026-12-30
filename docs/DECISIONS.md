# Product and Architecture Decisions

Version: 1.0
Owner: Andrej Mlynarcik
Status: Approved Baseline

## Decision Register

| ID   | Decision                | Approved Approach                                                                                      |
| ---- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| D001 | Learning Experience     | Hybrid education and gamification                                                                      |
| D002 | Home Screen             | Smart Hybrid Dashboard                                                                                 |
| D003 | AI Tutor                | Intelligent Learning Mentor                                                                            |
| D004 | Learning Journey        | School-aligned adaptive learning                                                                       |
| D005 | Curriculum Management   | Intelligent Curriculum Hub                                                                             |
| D006 | Gamification            | Adaptive Learning Adventure                                                                            |
| D007 | Exam Preparation        | Complete Exam Success System                                                                           |
| D008 | Parent Experience       | Intelligent Parent Companion                                                                           |
| D009 | Platform                | PWA first, native later                                                                                |
| D010 | Scalability             | Initially one family, expandable                                                                       |
| D011 | Visual Design           | Adaptive visual experience                                                                             |
| D012 | Knowledge Base          | Verified curriculum and AI                                                                             |
| D013 | AI Safety               | Educational guardrails                                                                                 |
| D014 | Learning Schedule       | Intelligent flexible planner                                                                           |
| D015 | Progress Measurement    | Holistic Learning Intelligence                                                                         |
| D016 | Delivery Strategy       | Architecture-first, incremental                                                                        |
| D017 | Planning Strategy       | Product blueprint before architecture                                                                  |
| D018 | Teaching Methods        | Intelligent multimodal learning                                                                        |
| D019 | Personalisation         | Intelligent learning companion                                                                         |
| D020 | Hosting                 | Cloud-agnostic, Vercel and Firebase                                                                    |
| D021 | AI Integration          | Multi-provider architecture                                                                            |
| D022 | Initial AI Provider     | Replaced by ADR-019: Groq and Cloudflare Workers AI                                                    |
| D023 | Curriculum Storage      | Firestore as authoritative versioned store; JSON/Markdown in Git for authoring (superseded by ADR-002) |
| D024 | Assessment              | Hybrid intelligent assessment                                                                          |
| D025 | Adaptive Engine         | Deterministic rules and AI                                                                             |
| D026 | Learning Memory         | Privacy-conscious structured memory                                                                    |
| D027 | Curriculum Quality      | AI-assisted pipeline with quality gates                                                                |
| D028 | Development Quality     | AI-assisted development and automated tests                                                            |
| D029 | Environments            | Development, preview and production                                                                    |
| D030 | Cost Management         | Intelligent optimisation, free-tier-first                                                              |
| D031 | Initial Build           | Vertical slice development                                                                             |
| D032 | Implementation Planning | Technical blueprint before coding                                                                      |
| D033 | Development Method      | AI-driven with engineering oversight                                                                   |

## Architectural Constraints

The following decisions must not be changed
without product owner approval:

- PWA-first strategy
- Vercel and Firebase baseline
- Modular monolith architecture
- Multi-provider AI gateway
- Verified curriculum requirement
- Hybrid assessment approach
- Privacy-conscious learning memory
- Free-tier-first infrastructure
- Automated quality gates

## Decision Change Process

When proposing a change:

1. Identify the existing decision.
2. Explain the reason for change.
3. Describe alternatives.
4. Evaluate cost, security and complexity.
5. Recommend an approach.
6. Request approval.
7. Record the approved outcome.

## Architecture Decision Record Template

### ADR-XXX: Decision Title

Status:
Proposed / Approved / Superseded

Context:
Why is the decision necessary?

Options:
What alternatives were considered?

Decision:
What approach was selected?

Rationale:
Why was it selected?

Consequences:
What trade-offs follow?

Approval:
Who approved the decision?

Date:
When was it approved?

## Architecture Decision Records

### ADR-001: Student Sign-in Method

Status:
Approved

Context:
A 12-13-year-old student needs a simple sign-in
that a parent can manage without the student
owning an email address.

Options:
Parent-created email link; username and PIN;
the student's Google account.

Decision:
Students sign in with a username and PIN.
Google and other sign-in providers may be
linked to the same account later.

Rationale:
Simple for the student and fully parent-managed.

Consequences:
Username and PIN is not a built-in Firebase
method. The server verifies a salted PIN hash
and issues a Firebase custom token. Attempts
must be rate-limited with temporary lockout.
Only a linked parent may reset a PIN.

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-03

### ADR-002: Curriculum Master Copy

Status:
Approved

Context:
D023 named Markdown, Git and Firebase without
stating which is authoritative.

Options:
Git as master with Firestore as a published copy;
Firestore as master.

Decision:
Cloud Firestore is the authoritative store
for curriculum content and student data.
JSON and Markdown in Git may be used for
authoring and seed content, validated before
import.

Rationale:
One data platform for content and progress.

Consequences:
Git history no longer records content changes.
Every curriculum document carries a version
number; earlier versions are archived in
Firestore, never overwritten. Assessment
attempts reference the content version used.

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-03

### ADR-003: Firestore Region

Status:
Approved

Context:
The Firestore location cannot be changed after
a project is created, and the user is in England.

Options:
`europe-west2` (London); other EU or US regions.

Decision:
Use `europe-west2` (London) for all Firebase
projects (preview and production).

Rationale:
Keeps UK children's data in the UK and
gives low latency.

Consequences:
Some Firebase features are not available
in every region; check before adopting them.

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-03

### ADR-004: Package Manager and Runtime

Status:
Approved

Context:
The repository needs a package manager and
Node.js version.

Decision:
npm and Node.js 22 LTS, with Next.js App Router.

Rationale:
npm ships with Node.js, so no extra tool is needed.

Consequences:
Lockfile is `package-lock.json`.

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-03

### ADR-005: Runtime Validation Library

Status:
Approved

Context:
CLAUDE.md requires runtime validation of input, API
requests and responses, and configuration.

Options:
Zod; Valibot; hand-written checks.

Decision:
Use Zod for runtime validation and inferred TypeScript types.

Rationale:
Widely used with Next.js and TypeScript, no runtime
dependencies, one schema gives both validation and types.

Consequences:
Adds the `zod` dependency. Shared and domain code may
import it.

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-04

### ADR-006: Client Data Access

Status:
Approved. ADR-029 replaced its direct reads on 2026-12-24.

Context:
The architecture needed a decision on whether the browser
reads Firestore directly or only through server APIs.

Options:
Server APIs only; direct client reads under security rules
with server-only writes.

Decision:
The browser may read a signed-in user's own data directly
from Firestore, enforced by Firestore security rules.
All writes go through authenticated server APIs using the
Firebase Admin SDK. Client writes are denied by the rules.

Rationale:
Direct reads give faster, real-time screens and lower server
load. Keeping writes on the server keeps assessment, mastery
and progress authoritative and validated (ARCHITECTURE.md
section 4).

Consequences:
Firestore security rules become a critical security boundary.
Every collection readable by clients needs rules tests for
own-data access, cross-student denial and parent-link checks
before release. Rules start as deny-all and open one collection
at a time. Session handling for server-rendered pages (ID token
or session cookie) is decided with authentication (task 12).

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-04

### ADR-007: Server Sessions and Role Claims

Status:
Approved

Context:
ADR-006 left open how the server recognises the signed-in user
for server-rendered pages and APIs, and whether accounts carry
an explicit role.

Options:
HttpOnly session cookie created from a Firebase ID token;
ID token sent with every request. Role custom claims, or
inferring the role from stored data.

Decision:
After Firebase sign-in in the browser, the client posts its ID
token once to POST /api/v1/auth/session. The server verifies it
(including revocation and a sign-in no older than 5 minutes) and
sets a Firebase session cookie: HttpOnly, SameSite=Strict, Secure
outside local development. Sessions last 5 days for parents and
12 hours for students. Sign-out revokes the user's sessions on
every device. State-changing auth endpoints require a same-site
Origin and a JSON body.

Every account carries a `role` custom claim (`parent` or
`student`) set only by the server. Email/password accounts become
parents through POST /api/v1/auth/parents; custom-token (student)
accounts can never become parents. Server checks and Firestore
rules check the role as well as IDs.

Rationale:
Works with server-rendered pages, supports immediate revocation,
keeps tokens away from page scripts, and gives defence in depth
against a student account reaching parent features.

Consequences:
Session cookies are verified with Firebase on every request
(not cached). The browser stays signed in to Firebase for direct
reads (ADR-006). Parent sign-up is open to anyone with an email
address; this exposes no child data, but a sign-up allowlist or
email verification should be considered before production.

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-04

### ADR-008: Student PIN Sign-in

Status:
Approved

Context:
ADR-001 chose username and PIN sign-in for students. A short PIN
needs strict storage and attempt limits to be safe.

Options:
PIN length and rules, hashing method, throttling policy, and who
may create student accounts.

Decision:

- PINs are 4 to 6 digits. Same-digit, sequential and repeated-pair
  PINs (0000, 1234, 9876, 1212) are refused.
- PINs are stored only as salted scrypt hashes (N=2^17, r=8, p=1)
  in the server-only `studentCredentials` collection.
- Every attempt is counted before the PIN is checked. After 5
  failures the account is locked for 15 minutes; each further
  lockout doubles, up to 24 hours. A correct PIN or a parent's
  PIN reset clears the count.
- Only a signed-in parent creates students, who are linked to that
  parent. Only a linked parent may reset a PIN; a reset signs the
  student out everywhere.
- Sign-in returns a Firebase custom token for an account with the
  `student` role and no personal data; the browser exchanges it for
  a session (ADR-007, 12-hour student sessions).
- Wrong PINs and unknown usernames give the same error and take the
  same time.

Rationale:
Keeps sign-in simple for a child while making guessing slow and
stored PINs useless to read.

Consequences:
A locked-out student can be helped immediately by a parent. Repeated
lockouts reveal that a username exists. Per-device or per-IP limits
and a secret pepper for PIN hashes should be considered before
production (task 15).

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-04

---

### ADR-009: Sign-in Hardening Before Real Data

Status:
Approved

Context:
ADR-008 left per-client limits and a PIN pepper for task 15. Before a
real Firebase project exists, anyone who finds the site could also
create a parent account.

Options:
Open parent sign-up, email verification, or an invitation list;
per-account limits only, or per-client limits as well; plain or
peppered PIN hashes.

Decision:

- Parent accounts can only be created by email addresses listed in
  the server-only `PARENT_SIGN_UP_ALLOWLIST`. Existing parents keep
  their access if removed from it. Open sign-up is allowed only with
  the local emulators.
- Per-client limits on unauthenticated endpoints: 30 student sign-in
  attempts per 15 minutes and 20 parent registrations per hour, keyed
  by an HMAC of the IP address, in the server-only `rateLimits`
  collection.
- PIN hashes are peppered with the server-only `PIN_PEPPER`
  (`scrypt-hmac`). Older unpeppered hashes still verify.
- A real Firebase project cannot be configured without both secrets.

Rationale:
Keeps the app private to the family while it is being built, and makes
both online PIN guessing and offline attacks on a leaked database much
harder.

Consequences:
Email addresses are not verified yet, so someone who knows an invited
address could register it first. Email verification should be added
before the list grows beyond the family. Losing or changing
`PIN_PEPPER` makes every PIN unusable; parents would need to reset them.

Approval:
Andrej Mlynarcik (product owner)

Date:
2026-12-04

### ADR-010: Mastery Rules

Status:
Approved.

Context:
M4 needs a mastery record per learning objective. CLAUDE.md sections
11 to 13 require mastery to rest on assessment evidence, use
deterministic and explainable rules, keep independent answers apart
from assisted ones, and never come from unvalidated AI-generated
questions alone. CURRICULUM_STRATEGY.md section 10 names the levels.
Each objective has only two or three questions so far.

Options:
Stored mastery records updated with each answer, or a level computed
from the attempts each time it is read; a score or probability model,
or fixed rules.

Decision:

- Levels per objective, from answers to that objective's catalogued
  questions. Only correct answers given without hints or a worked
  example ("own answers") count. Each level needs the ones before it:
  - Not started: no answers.
  - Beginner: answered, but no own answer yet.
  - Developing: an own answer to one question.
  - Confident: own answers to 2 different questions.
  - Proficient: one of them is an `apply` or `challenge` question.
  - Mastered: own answers at least 7 days apart (knowledge kept).
- Formal mastery counts only questions that are `approved` or
  `published` at the version answered. A level that needs unreviewed
  questions is shown as a "practice estimate", together with the formal
  level, and never as formal mastery.
- The level is computed from `practiceAttempts` when read, not stored,
  so a change to the rules (in `masteryRules`) applies to all evidence.
- Every level comes with its reason, in plain words.

Rationale:
Fixed rules can be explained to a student and parent, and tested.
Computing on read needs no new collection and no migration while the
rules are still being tuned.

Consequences:
While all questions are drafts, every level is a practice estimate.
Because help seen on a question sticks to it, a student who used a hint
needs a different question to show an own answer; small question banks
make this harder. Levels do not go down yet: forgetting will be handled
by revision scheduling. Reading all of a student's attempts is cheap
now but should become a stored record if the attempt count grows large.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a
Claude Code session: "Approve", in answer to approving ADR-010 to
ADR-016 as written.

Date:
2026-12-07

### ADR-011: Revision Scheduling

Status:
Approved.

Context:
M4 needs revision scheduling from assessment evidence, with
deterministic, explainable rules (CLAUDE.md section 13).

Options:
Fixed intervals per mastery level, a spaced-repetition algorithm such
as SM-2 with per-item ease factors, or a learned model.

Decision:

- Each practised objective gets a revision date, counted from the last
  correct answer given without help:
  - Developing: 2 days
  - Confident: 4 days
  - Proficient: 7 days (the gap Mastered needs, ADR-010)
  - Mastered: 21 days
- An objective with no answer without help yet (Beginner) is due 1 day
  after it was last practised.
- Objectives never practised are not scheduled.
- Due objectives are listed first, most overdue first, then the next
  three coming up, each with the reason. Students get a link to the
  lesson's practice.
- Computed when the dashboard is read, like mastery; the gaps are in
  `revisionRules`.

Rationale:
Gaps that grow with the level give spaced practice that a student and
parent can follow, without per-question state.

Consequences:
Levels never go down, so a missed revision only stays due; it does not
lower mastery. Revision practises the whole lesson's questions, and
because help sticks to a question (ADR-010), re-answering a question
first seen with help does not move the date on.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a
Claude Code session: "Approve", in answer to approving ADR-010 to
ADR-016 as written.

Date:
2026-12-08

### ADR-012: Prerequisite Checks

Status:
Approved.

Context:
M4 includes prerequisite checks. Objectives already list their
`prerequisiteIds`. CLAUDE.md section 13 asks for deterministic,
explainable rules.

Options:
Lock lessons until prerequisites are mastered, or advise only; the
level that counts as ready.

Decision:

- Advice only: no lesson or practice is ever locked.
- A prerequisite is ready when the student is at least Confident in it
  (ADR-010), the level that means "solves standard questions".
- A lesson page lists the prerequisites of its objectives that are not
  ready, with the student's level and a link to the lesson that teaches
  each, and says the student may carry on.
- Prerequisites taught in the same lesson, or with no practice
  questions to assess them, are not listed.

Rationale:
Students, and parents choosing what to work on, keep control, while
being pointed to the likely cause of difficulty. Locks would frustrate
a student who already knows the material from school.

Consequences:
Until a prerequisite has questions, it cannot be checked. Practice
estimates (unreviewed questions) count, because this is only advice,
not formal mastery.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a
Claude Code session: "Approve", in answer to approving ADR-010 to
ADR-016 as written.

Date:
2026-12-08

### ADR-013: Practice Order

Status:
Approved.

Context:
M4 includes difficulty progression. Each lesson has only a few
questions, tagged `core`, `apply` or `challenge`, and a practice
session shows all of them.

Options:
A fixed order; skip questions the student has already shown; pick a
difficulty from the mastery level; an adaptive algorithm that picks
each question from the last answer.

Decision:

- A session keeps teaching order: by objective, then core, apply,
  challenge.
- Questions the student has already answered correctly without help
  move to the end, marked "Review", so practice starts where the
  student is. Nothing is hidden: the student can still practise them.
- The practice page says how many come at the end as review.
- The order is worked out when the page loads, from the per-question
  summaries; nothing new is stored.

Rationale:
With two or three questions per lesson, choosing questions one by one
adds little. Reordering puts effort where it is needed, keeps every
question available, and is easy to explain.

Consequences:
The order changes between sessions, not within one. When question banks
grow, choosing a subset by level may be worth revisiting.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a
Claude Code session: "Approve", in answer to approving ADR-010 to
ADR-016 as written.

Date:
2026-12-08

### ADR-014: XP and Badges

Status:
Approved.

Context:
M4 includes XP and achievements. CLAUDE.md section 12 says XP must not
be confused with mastery, and the mission puts learning before
engagement.

Options:
XP for every answer, or only correct ones; unlimited repeats or a cap;
stored totals or computed on read; badges for effort, streaks or levels.

Decision:

- XP: 10 for a correct answer given on the student's own, 5 for one
  given with help, nothing for a wrong one. Each question earns XP once
  a day (London time), at its best, so repeating a question does not
  add up.
- Badges: First steps (first practice), Three in a row (practice on 3
  days in a row), Feeling confident (an objective at Confident) and
  Mastered it (an objective at Mastered). Badges use the mastery level
  shown, including practice estimates, because they are rewards, not
  records.
- The current streak counts days in a row with practice, and stays
  alive until the end of the day after the last practice.
- XP never feeds mastery, and the page says so. Everything is computed
  from `practiceAttempts` when read; nothing is stored.
- Students and their linked parents see the same achievements.

Rationale:
Rewards effort and doing it on your own, without rewarding grinding the
same question or guessing. Computing on read keeps the rules easy to
change.

Consequences:
There are no leaderboards and nothing to spend XP on. Changing the rules
changes past XP totals, which is acceptable while there are no real
students.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a
Claude Code session: "Approve", in answer to approving ADR-010 to
ADR-016 as written.

Date:
2026-12-08

### ADR-015: Knowledge Gaps and Next Steps

Status:
Approved.

Context:
M5 asks for knowledge gap summaries and basic learning recommendations
for parents (DEVELOPMENT_PLAN section 8, PRD section 11). CLAUDE.md
section 13 asks for deterministic, explainable recommendations.

Options:
Rules over the recorded answers and mastery levels, or AI analysis of
the answers. AI is left for later, for misconceptions (AI_STRATEGY.md),
and would send student data to a provider.

Decision:

- A knowledge gap is a practised objective that is not secure yet:
  - not yet on their own: answered, but never correctly without hints
    or a worked example; or
  - recent mistakes: answered on their own before, but at least 2 of
    the latest 3 answers were wrong.
- Up to 3 next steps, most important first: practise each gap again
  (trying without hints first); revise each objective due revision
  (ADR-011); start the first objective not started, in teaching order,
  whose prerequisites are all at Confident or above (ADR-012).
- Each gap and each step says why, in words. They are suggestions,
  never locks, and are computed from `practiceAttempts` when read;
  nothing is stored.
- Shown to linked parents on the student's page. The thresholds live
  in `gapRules` (`src/modules/adaptive-learning/recommendations.ts`).

Rationale:
Simple rules a parent can check against the answers shown on the same
page. They reuse mastery, revision and prerequisite rules rather than
adding new scores.

Consequences:
Gaps use practice estimates too, so draft questions count. A gap is
not a diagnosis of a misconception; that needs the AI tutor later.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a
Claude Code session: "Approve", in answer to approving ADR-010 to
ADR-016 as written.

Date:
2026-12-09

### ADR-016: Exam Readiness and the M7 Plan

Status:
Approved.

Context:
M7 asks for exam schedules, topic-based revision, timed assessments,
mock examinations, exam readiness indicators and parent revision
insights (DEVELOPMENT_PLAN section 10, decision D007). CLAUDE.md
section 13 asks for deterministic, explainable rules. Exam schedules and
timed sessions need new stored data; readiness does not.

Options:
A readiness score or percentage per topic, or named levels from the
existing mastery, revision and gap rules; build all of M7 at once, or
in small steps that each work on their own.

Decision:

- Readiness is given per topic, from its objectives with practice
  questions. An objective is secure when it is at Confident or above
  (ADR-010), has no knowledge gap (ADR-015) and no revision due
  (ADR-011).
  - Not started: no objective in the topic practised.
  - Building up: an objective is below Confident or not started.
  - Nearly ready: all at Confident or above, but a gap or revision due.
  - Ready: every objective secure.
- Each topic says why, and lists up to 3 objectives to work on:
  practised ones first, then ones not started, in teaching order.
- Readiness is a practice estimate unless every level rests on
  reviewed questions. It is computed when read; nothing is stored. The
  thresholds live in `readinessRules`
  (`src/modules/adaptive-learning/exam-readiness.ts`).
- Shown to the student ("Ready for tests?") and to linked parents
  ("Exam readiness").
- The rest of M7, one small PR each, every step needing no paid
  service:
  1. Exam schedules: a parent adds an exam (subject, date, topics) for
     a linked student. This adds a stored collection with
     server-side access only, so it gets its own ADR and data model
     change before it is built.
  2. Topic revision: a practice set across one topic's objectives,
     those to work on first. Built (no new data, no new API): up to 3
     questions from each objective readiness lists to work on, then 1
     from each of the topic's other objectives as a check, at most 10;
     within an objective, questions not yet answered on the student's
     own come first (ADR-013). Answers are ordinary practice attempts.
     The numbers live in `topicRevisionRules`
     (`src/modules/adaptive-learning/topic-revision.ts`); the student
     opens it from "Ready for tests?" at
     `/student/learn/{subject}/{topic}/revise`.
  3. Timed assessments and mock exams: a fixed set of questions with a
     time limit, started and marked on the server, recorded as answers
     on their own.
  4. Parent revision insights: readiness against the scheduled exams,
     with days left. Built (no new data, no new API): "Revision
     insights" on the parent's student page gives, for each exam from
     today on, how many of its topics are ready, the topics not ready
     (least ready first, each with up to 3 objectives to work on), the
     latest mock exam score for that exam (from the last 10 timed
     checks and mock exams), and one suggestion: start a topic not
     practised yet; else revise the least ready topic; else, with every
     topic ready, take a mock exam if none has been taken; else keep
     revising as items fall due. An exam 7 days away or fewer with a
     topic not ready is marked as soon. The parent dashboard shows the
     next exam on each student's card. The rules live in
     `revisionInsightRules`
     (`src/modules/exam-preparation/revision-insights.ts`).

Rationale:
Named levels reuse rules the parent can already check on the same page,
rather than adding a new score. Starting with readiness gives M7 value
with no new data, and the later steps build on it.

Consequences:
Readiness changes when revision falls due, so a topic can move from
Ready back to Nearly ready without new answers. That is intended: it
shows what needs revising before an exam.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a
Claude Code session: "Approve", in answer to approving ADR-010 to
ADR-016 as written.

Date:
2026-12-11

### ADR-017: Exam Schedules

Status:
Approved, with one change (below), by the product owner on 2026-12-12.

Context:
M7 step 1 (ADR-016): a parent records a student's upcoming exams, so
readiness (ADR-016) and revision can be shown against the exam date.
CLAUDE.md section 10 asks for parent-managed data, server-side
authorisation, minimal personal data and secure deletion.

Options:

- Who adds exams: the parent only, or the student too.
- What is stored: subject, topics and date only, or also a free-text
  name ("Spring term test").
- Storage: a new top-level collection read only by the server, or a
  subcollection under the student's profile that the browser can read.

Decision:

- A linked parent adds, changes and removes exams for their student.
  The student sees them.
- Change at approval: the parent can turn on, per student, "Let the
  student add their own exams" (off by default). While it is on, the
  student may add exams and change or remove the ones they added; never
  the parent's. Only the parent can turn it on or off. The setting is
  stored server-only in `examSettings/{studentId}`. Student requests use
  `/api/v1/student/exams`, with the student ID taken from the session.
- An exam has a subject, one or more of its topics (from the
  catalogue), a date, and an optional short name (up to 60
  characters, plain text). Nothing else is stored about it.
- Stored in a new top-level collection `examSchedules`, written and
  read only by the server (Admin SDK), like practice evidence.
  `firestore.rules` stays deny-all for it, and a rules test proves
  that.
- API, all after `requireStudentAccess(studentId, "parent")`; the
  student ID in the path is checked against the parent's links, never
  trusted:
  - `POST /api/v1/parent/students/{studentId}/exams`
  - `PATCH /api/v1/parent/students/{studentId}/exams/{examId}`
  - `DELETE /api/v1/parent/students/{studentId}/exams/{examId}`
    The exam must belong to that student, or the answer is 404.
- Validation with Zod on the server: the subject and topics must exist
  in the catalogue and the topics must belong to the subject; the
  date must be from today to 1 year ahead (London dates); at most 20
  upcoming exams per student. Exam changes are rate-limited per
  client (60 an hour, `rateLimits.examChanges`).
- Shown on the student's dashboard ("Coming up") and the parent's
  student page: each upcoming exam with days left and the readiness of
  its topics (ADR-016). An exam stays listed for 7 days after its date,
  then only the parent sees it, under "Past exams".
- Deleting a student deletes their exams and exam setting too, with
  the practice evidence (DATA_MODEL section 4).

Rationale:
Parent-only writes keep a child from entering data and match how
accounts are managed. A server-only collection needs no change to the
security rules, so the client can never read another student's exams.
Subject, topics and date are all readiness needs; the short name only
helps a family tell two exams apart.

Consequences:

- The free-text name is the only field a parent types. It is shown to
  the student and parent only, never sent to AI, and could hold
  personal details if a parent writes them; the form will say not to.
- Past exams are kept until the parent removes them or the student
  is deleted. An automatic clean-up (for example after 1 year) can be
  added once there is a scheduled job.
- Before real student data: exam dates are new personal data, so the
  privacy review (CLAUDE.md section 10) must include them.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-12 in a Claude
Code session: "I do approve but add to parent's menu option to turn it
on for kid." The change is recorded above.

Date:
2026-12-11 (approved 2026-12-12)

### ADR-018: Timed Assessments and Mock Exams

Status:
Approved as written by the product owner on 2026-12-13.

Context:
M7 step 3 (ADR-016): timed assessments and mock examinations. Practice
so far is untimed, marks each answer at once and offers hints and worked
solutions. An assessment is the opposite: no help, a time limit, and
the result at the end. The time limit has to be enforced by the server,
so an assessment needs new stored data. CLAUDE.md asks for
deterministic marking (section 12), server-side authorisation and
minimal data (section 10), and accessible interfaces (section 9).

Options:

- Kinds: a topic check only, or also a mock exam across the topics of
  a scheduled exam (ADR-017).
- Marking: each answer marked when saved, with the result hidden until
  the end; or the raw answers stored and all marked at the end.
- Evidence: results kept apart from practice, or each answer also
  counted as practice evidence (and so in mastery and readiness).
- Time: strict, or adjustable for students who need extra time.

Decision:

- Two kinds, started by the student only:
  - Topic check: 10 questions from one topic, 15 minutes.
  - Mock exam: from the topics of one of the student's upcoming exams
    (ADR-017), up to 20 questions, 30 minutes.
  - Time is 1.5 minutes a question, rounded up to whole minutes. The
    numbers live in `assessmentRules`.
- Questions are chosen by the server, deterministically: the topics'
  objectives in teaching order, taking one question from each in turn
  until the limit, so every objective is covered before any repeats.
  Within an objective, questions not yet in one of the student's
  assessments come first, then core, apply, challenge. Draft questions
  can be used; the result then says it is a practice estimate, as
  mastery does (ADR-010).
- Exam conditions: no hints, no worked solutions, no feedback until the
  end. Since 2026-12-24 the server also refuses practice of the check's
  own questions, for example in another tab, until the check is over. The student can move between questions and change answers until
  they finish or time runs out.
- Each answer is marked by the server when it is saved, with the same
  deterministic marking as practice (`src/modules/assessment/marking.ts`). Only the result (`correct` or
  `incorrect`) is stored, never the answer itself, and it is not
  returned until the assessment ends. Changing an answer replaces the
  result. Unreadable answers ("five") are refused, as in practice.
- The server owns the clock: it sets `startedAt` and `endsAt` when the
  assessment starts. Answers saved after `endsAt` (plus 30 seconds for
  the network) are refused. An assessment past `endsAt` is finished
  when next read, with the answers saved so far. The timer in the
  browser only displays the server's `endsAt`.
- Extra time (accessibility, WCAG 2.2.1; like exam access
  arrangements): a linked parent can set, per student, extra time of
  none, 25% or 50%, stored with the exam setting in
  `examSettings/{studentId}` (`extraTimePercent`, missing means none).
  A student can also choose "Practise without a timer", which is
  ordinary practice of the same questions and records nothing in
  `assessments`.
- One assessment in progress per student at a time; starting another
  while one is in progress returns that one.
- Evidence: when an assessment ends, each answered question is also
  recorded as a practice attempt with support `independent` and the
  assessment's ID (`assessmentId`, a new optional field; missing means
  ordinary practice). So assessments count towards mastery, revision
  and readiness like answers without help, and the rules in ADR-010 to
  ADR-016 do not change. Unanswered questions record nothing. This
  holds even if the student saw that question's hints or worked
  solution earlier in practice: confirmed by the product owner on
  2026-12-14 ("Yes", in answer to that question).
- Results: score, time taken, and per objective how many were correct,
  then each question with its result and its worked solution. Shown to
  the student at the end and on their dashboard, and to linked parents
  on the student's page (the last 10). Answers are never shown, as they
  are not stored.
- Stored in a new top-level collection `assessments`, written and read
  only by the server (Admin SDK), like practice evidence and exams.
  `firestore.rules` stays deny-all for it, proved by a rules test.
- API, students only, the student ID always from the session:
  - `POST /api/v1/student/assessments` with
    `{ kind: "topic_check", subjectId, topicId }` or
    `{ kind: "mock_exam", examId }`. The exam must be the student's
    own and upcoming.
  - `PUT /api/v1/student/assessments/{id}/answers/{questionId}` with
    the same answer body as practice (`attemptRequestSchema`).
  - `POST /api/v1/student/assessments/{id}/finish`.
  - Another student's assessment, or a question not in it, answers 404. Starts are rate-limited per client (20 an hour,
    `rateLimits.assessmentStarts`), and so are saved answers (300 an
    hour, `rateLimits.assessmentAnswers`), as each is a write.
- Deleting a student deletes their assessments, with the practice
  evidence (DATA_MODEL section 4).

Rationale:
Marking when saved keeps no answers on the server, only results, and
lets an assessment end cleanly when time runs out. Counting the answers
as practice evidence means a mock exam moves readiness, which is what a
student and parent would expect; they are answers without help, so
they are honest evidence. A server-owned clock cannot be paused from
the browser. Extra time is a setting the parent controls, so a child
does not have to ask for it in front of others.

Consequences:

- A new collection and a new optional field on `practiceAttempts`.
  Existing attempts are unchanged (missing `assessmentId` means
  practice), so the change is compatible.
- About 2 writes per answered question plus 2 per assessment; well
  inside the free tier at the expected scale.
- Selection is deterministic, so with few questions in a topic a
  retake repeats questions. More reviewed questions fix that over time.
- Before real student data: results are new data about a child, so the
  privacy review must include them, as for exam dates (ADR-017).

To be built in small PRs once approved:

1. Domain rules and storage (selection, timing, marking on save,
   in-memory and Firestore repositories, contract and rules tests,
   deletion).
2. API and the student's assessment page with timer and results.
3. Mock exams from an upcoming exam, the parent's extra-time setting,
   and results on the parent's page.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-13 in a Claude
Code session: "Approve", in answer to the three questions put with it
(assessment answers count towards mastery and readiness; extra time of
none, 25% or 50% set by a parent; 10 questions in 15 minutes and 20 in
30 minutes), so all three as proposed.

Date:
2026-12-12 (approved 2026-12-13)

### ADR-019: AI Tutor Gateway from Lingify (M3)

Status:
Approved by the product owner on 2026-12-14, with Gemini enabled as
well (see Approval).

Context:
M3 (DEVELOPMENT_PLAN section 6) asks for an AI provider interface, an
initial adapter, verified curriculum retrieval, guided tutoring,
response validation and usage controls. D022 and AI_STRATEGY section 3
name OpenAI and Gemini as candidates. On 2026-12-14 the product owner
asked: "use ai tutors from my lingify project, i do have them free
there." Lingify (repository A1A2EnglishApp) has a working server-side
AI gateway, `api/_ai.js`. It speaks the OpenAI chat format and tries
free providers in order until one answers: a custom OpenAI-compatible
server, Groq, Cloudflare Workers AI, OpenRouter free models and Gemini's
free tier, with Meta's paid API last. Keys are Vercel environment
variables only. CLAUDE.md requires that AI requests pass through
authenticated server logic (section 14), that students' data stays
minimal (section 10), that no paid service is enabled without approval
(section 15), and that AI never grants mastery or approves content
(sections 11 and 12).

Options:
Build a new OpenAI or Gemini adapter and evaluate first (D022); or port
Lingify's provider chain, which the product owner already runs on free
tiers.

Decision:

- **Gateway.** Port Lingify's provider chain to TypeScript, server only:
  - The domain interface `TutorGateway` lives in
    `src/modules/ai-tutor/`; the HTTP providers live in
    `src/infrastructure/ai/`.
  - Providers are tried in order, each with its list of models, a
    timeout, and skip on 401 or 403, as in Lingify 3.22.0.
  - It uses the same environment variable names as Lingify
    (`GROQ_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`,
    `OPENROUTER_API_KEY`, `GEMINI_API_KEY`, `AI_BASE_URL`,
    `AI_API_KEY`, and the `*_MODEL` settings), so the same keys can be
    added to this project's Vercel settings.
  - Keys are never in code, the browser, tests or chat.
- **Free only.** Meta's paid API (`LLAMA_API_KEY`) is not ported. Only
  free tiers are used, and a provider that runs out answers with an
  error, never a charge. When all fail, the student gets the verified
  content (AI_STRATEGY section 14).
- **Which providers may receive student requests.** Only those whose
  terms say API inputs are not used to train models or kept beyond
  processing, checked by the product owner against current terms
  before each is enabled (privacy review section 6):
  - On, as the product owner chose: Groq, Cloudflare Workers AI and
    Gemini's free tier, tried in that order. Google's terms for unpaid
    services allow use of inputs to improve its products; the product
    owner accepted this for the minimal data below, and the privacy
    review records it.
  - Off: OpenRouter free models (data use depends on the model's
    host) and the custom server (`AI_BASE_URL`), until the product
    owner decides otherwise.
  - An allowlist setting, `AI_PROVIDERS`, enables them by name.
- **Data sent.** Only verified curriculum and the answer:
  - the objective statement;
  - the question, its correct answer and its worked explanation;
  - the student's answer;
  - "Year 8".
  - Never a name, username, ID, other answers or any other record.
  - Student text is limited to 200 characters and wrapped as data,
    never as instructions (AI_STRATEGY section 11).
- **First features, one small PR each:**
  1. The gateway with a fake provider for tests, response validation,
     usage limits and a "golden" scenario suite (AI_STRATEGY
     section 16) that runs in CI without network access.
  2. "Why is my answer wrong?" after a wrong practice answer (like
     Lingify's `why` mode). The reply is JSON `{why, tip}`. It is
     checked for shape and length, and it must not contradict the
     verified answer; otherwise the verified explanation is shown.
  3. "Explain it another way" on a lesson, built on the same checks.
  - Never during timed checks and mock exams (ADR-018).
- **Evidence.** Asking the AI counts as help: it is recorded like
  viewing the worked solution, so it never raises formal mastery or
  counts as independent (ADR-010). AI replies are never stored and
  never become curriculum (CURRICULUM_FORMAT section 3).
- **Usage.**
  - Each student gets 20 AI requests a day. The count is kept in a new
    server-only collection, `aiUsage/{studentId}_{day}`, holding only
    a count, and it is deleted with the student.
  - A per-client rate limit applies, as for other routes.
  - Nothing of the conversation is logged.
- **Parents** see on the student page that the AI tutor exists and what
  it receives, and can turn it off for their student (default: off
  until the parent turns it on).
- **Privacy review.** Before production use, section 6 lists each
  enabled provider and item 11 is closed.

Rationale:
The product owner already runs these providers on free tiers, so M3
needs no paid service. Their shared format keeps the gateway
provider-independent, as AI_STRATEGY section 3 asks. Limiting the data
sent to verified curriculum and one answer means no personal data needs
to leave the app.

Consequences:

- D022 (evaluate OpenAI and Gemini) is replaced by evaluating the
  enabled free providers with the golden suite on Vercel Preview.
- Free tiers change without notice; when they fail, the app falls back
  to verified content.
- This sandbox cannot reach the providers, so live checks run on Vercel
  Preview, never in CI.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-14 in a Claude
Code session: "Approve ADR-019, Groq and Cloudflare, and Gemini, 20 a
day, off", in answer to four questions: approve ADR-019; which
providers (Groq and Cloudflare were proposed; Gemini was proposed off
because of its free-tier terms, and the product owner chose to enable
it); 20 AI requests per student per day; the parent switch off by
default.

Date:
2026-12-14

Amendment (2026-12-23): Google Gemini removed
The product owner decided: "keep AI tutor, and remove possibility to use
Gemini from the code." The Gemini API Additional Terms of Service
(effective 2026-03-23) forbid use in an application "directed towards or
[...] likely to be accessed by individuals under the age of 18", and
allow only paid services for users in the UK. Students here are 12 or
13, so Gemini could not be used on any tier. The code no longer has a
Gemini provider, its settings are ignored, and `AI_PROVIDERS` refuses the
name. Where this ADR mentions Gemini above, this amendment replaces it.

The other providers' terms, read by Claude on 2026-12-23 (not legal
advice):

- **Groq** (Services Agreement): "You must be 18 years of age or older to
  access or use the Cloud Services", and the agreement counts an app's
  end users among those who use them. **Doubtful for students**: ask Groq
  in writing, or set `AI_PROVIDERS=cloudflare`, before real students use
  the tutor.
- **Cloudflare**: its developer platform terms and AI Services Acceptable
  Use Policy have no age limit for end users. Its main agreement and the
  models' own licences were not read.

The tutor stays off until a parent turns it on.

### ADR-020: Graphs as Data, Drawn by the App (M6)

Status:
Approved by the product owner on 2026-12-18 (see Approval).

Context:
Lessons and questions could only use text and tables. Straight-Line
Graphs (PR #89) had to describe every graph in words, and Statistics
needs bar charts and scatter graphs. Lesson Markdown deliberately
refuses images and HTML (CURRICULUM_FORMAT section 8), so content
cannot inject markup.

Decision:

- A graph is **data**, validated with Zod (`graph.ts`): a `coordinate`
  graph (axes, lines, points) or a `bar` chart.
- The app draws it as **SVG with React**, placing every value as an
  attribute or text, never as markup. No new dependency.
- Lessons use a fenced ` ```graph ` block; questions use an optional
  `figure` field. Existing content stays valid, so this is a compatible
  schema change.
- Every graph has a required `description`, used as the picture's
  accessible name and as what the AI tutor receives.
- More kinds (such as pie charts) are added the same way when content
  needs them.

Rationale:
Data keeps the security rule (no markup from content), lets validation
catch mistakes such as points off the axes, and makes graphs readable
by screen readers and the AI tutor. Drawing in React needs no charting
library.

Consequences:

- Graph content is reviewed like any other content: a graph in a draft
  question is draft.
- The AI tutor sees a graph's description, not the picture, so the
  description must be complete.
- Points are objects (`{ "x": 2, "y": 3 }`), not pairs (`[2, 3]`):
  Firestore cannot store an array inside an array, which a line's points
  would be. The first version used pairs; the import into the emulator
  refused the first question with a figure, before any content used
  them (PR #91).

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-18 in a Claude
Code session: "yes", in answer to "Should I add generated graph pictures
to lessons and questions before writing the Statistics topic?"

Date:
2026-12-18

### ADR-021: Privacy decisions: extra time consent, lawful basis and retention

Status:
Approved

Context:
The privacy review (docs/PRIVACY_REVIEW.md, section 9) left three
decisions to the product owner before real student data may be
processed: whether extra time is special category data, the lawful
basis for each purpose, and how long student data is kept.

Decision:

- **Extra time** is treated as possible special category data (UK GDPR
  Article 9: it can reveal a special educational need). The Article 9
  condition is the parent's **explicit consent**. Extra time above 0 is
  stored only when the parent ticks a consent box; the server refuses it
  otherwise (`consent_required`) and records when consent was given
  (`examSettings.extraTimeConsentAt`). Choosing "None" withdraws consent
  and removes the setting. Extra time saved before this decision,
  without consent, is never applied.
- **Lawful basis** (Article 6):
  - _(Replaced for the student's data by ADR-022.)_ Contract with the
    parent, 6(1)(b), for the service itself: the
    parent and student accounts, lessons, practice, progress, exams,
    assessments and the parent's view of them.
  - Legitimate interests, 6(1)(f), for security: rate limits, sign-in
    lockouts, session cookies and logs.
  - Consent of the parent, 6(1)(a), for the optional AI tutor (it is
    off until the parent turns it on, ADR-019).
- **Retention**: a student who has not signed in for **12 months** is
  deleted with all their data, as when a parent deletes them. Only the
  student's own sign-ins count: a parent signing in does not keep an
  unused child's data. From 11 months, a linked parent's dashboard says
  which students will be deleted and when, with a "Keep" button that
  restarts the 12 months. A daily **GitHub Actions** workflow runs
  the deletion with the Firebase key already saved in GitHub, as the
  curriculum import does. No email is sent: the app has no email
  provider, and adding one needs a separate decision.

Rationale:
Explicit consent fits a setting the parent chooses and can remove at
any time. A contract is the natural basis for the service a parent
signs up for, so withdrawing consent for the AI tutor does not stop the
rest. Twelve months covers a school year with holidays. GitHub Actions
needs nothing new in Vercel and costs nothing at this scale.

Consequences:

- A parent who never signs in sees no warning before deletion; the
  privacy notice must say so.
- Deletion cannot be undone. The daily job deletes only students
  inactive for 12 months, and reports how many it deleted.
- These choices are the product owner's; a qualified adviser should
  confirm the lawful basis before real student data is processed. The
  privacy review is still not signed off.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-20 in a Claude
Code session, choosing "Keep, explicit consent" (extra time),
"Contract + LI + consent" (lawful basis), "Delete after 12 months"
(retention), "GitHub Actions" (scheduler), "In-app notice" (warning),
then "Student use + Keep button" (what counts as use).

Date:
2026-12-20

### ADR-022: Legitimate interests for the student's data

Status:
Approved

Context:
ADR-021 used the contract with the parent as the lawful basis for the
whole core service, on Claude's recommendation. Article 6(1)(b) covers
people who are party to the contract. The student is not: the parent
agrees to the terms.

Decision:

- **Legitimate interests**, 6(1)(f), for the student's data: their
  account, lessons, practice, progress, exams, assessments and the
  parent's view of them. The written assessment is
  `docs/LEGITIMATE_INTERESTS.md`.
- **Contract with the parent**, 6(1)(b), only for the parent's own
  account and agreement to the terms.
- Unchanged from ADR-021: legitimate interests for security, the parent's
  consent for the AI tutor, explicit consent for extra time, and
  retention.

Consequences:

- Students and parents have a right to object to this use. The notices
  say so, and objections go to the contact address.
- A qualified adviser should confirm this, and whether a parent's consent
  is enough for a student aged 13, before real student data is processed.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-23 in a Claude
Code session: "Change the legal basis.", in answer to a question
proposing legitimate interests instead of contract. This approves the
basis, not the assessment's wording.

Date:
2026-12-23

### ADR-023: Verified email addresses for parents

Status:
Approved

Context:
Only invited email addresses can create a parent account (ADR-009), but
nothing proves the person owns the address. Someone who knows an invited
address could register it first, then add students under it. ADR-009 says
to add verification before the list grows beyond the family.

Options:

1. Firebase's own verification email. Free: the no-cost plan sends up to
   1,000 a day (checked 2026-12-24).
2. One-time invitation codes sent by the product owner. No email needed,
   but codes must be made, stored and passed on by hand.
3. Leave it as it is. Reasonable only while the family is the only user.

Decision: option 1.

- After sign-up, Firebase emails a link. Until it is used, the parent
  sees only a "Check your email" page, with buttons to send it again and
  to sign out.
- The **server** decides, from the verified Firebase token, never from
  anything the browser says. It gives the parent role, and records
  agreement to the terms, only once the address is verified. Without the
  role there is no session, so no student can be added.
- The email address must still be on the invitation list.
- Existing parent accounts keep working. They are asked to verify the
  next time they sign in, and nothing is deleted. Only test accounts
  exist today.
- The app makes the parent wait 60 seconds before sending again. That is
  a courtesy, not a security control: the real limits are Firebase's.

Consequences:

- **Remaining risk:** someone could register an invited address and hope
  its owner clicks the link. When inviting someone, tell them to open a
  confirmation link only if they have just signed up
  (docs/ENVIRONMENTS.md section 7). Resetting the password by email takes
  the account back.
- An account whose address is never confirmed stays in Firebase
  Authentication (email and password hash only) until removed by hand.
- A parent who cannot receive the email cannot finish signing up.
- Verification proves the address, not parental responsibility.
- Browser tests need the emulator's verification links.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-24 in a Claude
Code session ("Merge, approved"), in answer to a question listing this
with three other decisions.

Date:
2026-12-24

### ADR-024: Backups and error alerts

Status:
Approved. The server error log is built (`docs/ENVIRONMENTS.md` section
15). The daily check waits for a live site, and backups for Blaze.

Context:
There is no backup of the database, and nothing tells the product owner
when the site is broken. Both matter once real students use it.

**Backups.** Firestore's scheduled backups need the paid Blaze plan
(checked 2026-12-24).

1. **No backup at first.** Free. A mistake or a fault could lose a
   student's progress for good. Parents can already download a student's
   records, but the app cannot load them back.
2. **Scheduled backups on Blaze.** Reliable and restorable, stored in the
   same place as the database. It needs a billing account; a budget alert
   warns about spending but does not stop it.
3. **A home-made daily copy** through GitHub Actions. Free, but it would
   put children's data in GitHub, which today holds none.

Decision: option 1 for the first student in the product owner's own
family, and option 2, kept for 7 days, before any other family joins.
Option 3 is rejected on privacy grounds. Backups also keep deleted data
for up to 7 more days, so the privacy notices, which now say deletion is
immediate, must change first.

**Error alerts.**

1. **A daily check with GitHub Actions** that opens the public pages of
   the live site. GitHub emails the owner if it fails. Free, and it
   touches no personal data.
2. **An error-tracking service.** Better detail, but a new company would
   receive data from children's devices.

Decision: option 1, plus server errors written to Vercel's own logs as an
error type and page name only: no names, IDs or answers.

Consequences:

- Until option 2 for backups, lost progress cannot be recovered.
- A daily check can miss a fault for up to a day, and does not see
  problems behind sign-in.
- Enabling Blaze needs its own approval, with current prices.

Approval:
Approved by Andrej Mlynarcik (product owner) on 2026-12-24 in a Claude
Code session ("Merge, approved"), in answer to a question listing this
with three other decisions. It does not approve
enabling the paid Blaze plan.

Date:
2026-12-24

## ADR-025: The student agrees too

Status: Approved by the product owner on 2026-12-24, with the wording
the student and parent read (pull request #124).

The AI tutor and extra time rely on consent. A child of 13 or over can
give their own; under 13 a parent must. The app does not know which
applies (`docs/ICO_CHECK.md`, section 4).

Decision:

- Both must say yes: the parent turns the feature on, then the student
  agrees on their dashboard ("Your choices"). No date of birth is asked.
- The server enforces it. AI requests are refused
  (`403 ai_not_agreed`), and new checks use normal time, until the
  student agrees. Existing settings count as not agreed.
- The student agrees only for themselves: the ID comes from their
  session, and they can't turn a feature on or choose an amount.
- The student can stop at any time. A parent turning the tutor off, or
  changing the amount of extra time, ends the agreement, so the student
  is asked again.
- The parent sees whether the student has agreed. Only the latest
  agreement date is kept, not a history.
- An assessment already started keeps the time it started with.

## ADR-026: Parents confirm parental responsibility

Status: Approved by the product owner on 2026-12-24, with the wording
(pull request #130).

For a child under 13, the service must make reasonable efforts to check
that the person consenting has parental responsibility.

Decision, for a few invited families the product owner knows:

- At sign-up the parent ticks a second box: they are an adult with
  parental responsibility for each child they add. The server refuses to
  register a parent without it (`responsibility_required`).
- It is recorded with the agreement to the terms. Parents who signed up
  earlier are asked on their dashboard; their use is not blocked.
- The product owner checks each family before inviting them and keeps a
  short private record (`docs/ENVIRONMENTS.md`, section 7). It is never
  kept in this repository.

A tick box is a declaration, not proof. Opening to the public needs a
stronger check.

## ADR-027: An admin account, and parents who sign up themselves

Status: Approved by the product owner on 2026-12-24, with one change to
the proposal: families may also sign up without an invitation. The
product owner accepted that such a family waits for a check (below) and
the wording on 2026-12-24 (pull request #132).

Decision:

- One admin account, separate from any parent account. Its address is the
  server setting `ADMIN_EMAIL`; without it there are no admin pages. The
  account is created by hand in the Firebase console, never in the app.
- The `admin` role is given only to that address, once confirmed, signed
  in with a password. It is believed only while the address still matches
  the setting, so removing or changing the setting ends access at once.
- Admin sessions last one hour. The admin can't read any student's
  profile, progress, scores or answers.
- No second sign-in step for now: Firebase needs a paid-capable upgrade.
  Look at it again before opening to the public.
- **Families page:** the admin invites a family or sees one that signed
  up, and records how they know them and that they checked parental
  responsibility. It shows the parent's email address and dates, and
  nothing about any child, not even how many there are. Invitations are
  sent from the admin's own email app: there is no email service.
- **Signing up without an invitation:** once `ADMIN_EMAIL` is set, anyone
  may create a parent account, and it waits. The server refuses to add a
  child (`awaiting_check`) until the admin has recorded the check. This
  keeps the "reasonable efforts" check of ADR-026 and replaces the
  invited list of ADR-009. Without `ADMIN_EMAIL`, the list still decides
  who may sign up.
- Addresses on `PARENT_SIGN_UP_ALLOWLIST` may add a child already; the
  page asks the admin to record a check for them too.
- The admin can decline a waiting family, which deletes its account, but
  never one that is checked or has a child.
- The record (`families`) is deleted with the parent's account. Each
  admin change logs what kind of change it was, without personal details.

## ADR-028: Unused invitations and accounts are deleted after 90 days

Status: Accepted by the product owner on 2026-12-24, with the wording in
the privacy notice, on the parent dashboard and on the admin page.

An invitation or a parent account that is never used still holds an
email address, which UK GDPR says not to keep longer than needed.

The daily job (ADR-021) deletes:

- an invitation nobody signed up with, 90 days after the admin's check;
- an adult's account 90 days after its last sign-in, if the admin has not
  checked it and it has no child. This includes addresses never
  confirmed.

It never deletes a checked family, a family with a child, or the admin.
An address on `PARENT_SIGN_UP_ALLOWLIST` is not protected by itself: such
a parent can sign up again. An admin account that was created but never
confirmed is deleted too, and can be created again.

## ADR-029: The browser never reads the database directly

Status: Approved by the product owner on 2026-12-24.

ADR-006 allowed the browser to read the signed-in user's own data directly
from Firestore, for faster screens. No screen was ever built that way:
pages are rendered on the server. The open rules therefore only add risk.
A read with a saved Firebase sign-in would skip the app's own session
checks.

Decision: `firestore.rules` denies every client read and write. The server
keeps checking the session, the role and the parent-student link on every
request. If a live screen is ever needed, a new decision opens only what
it needs.

The rules take effect only when they are deployed by hand
(ENVIRONMENTS.md).

## ADR-030: A new look for the whole app

Status: Direction approved by the product owner on 2026-12-24, from a
mock-up of the welcome, home, learn and practice screens.

- Rounded white cards on light grey, black buttons, one soft colour per
  subject, and drawings made for this app instead of photos of people.
- The shared looks (`btn`, `card`, `field`) live in
  `src/app/globals.css`, so a change there reaches every page.
- On a phone the student menu sits at the bottom of the screen. It makes
  way on question pages, and on short or zoomed screens.
- The Inter font (SIL Open Font License) is served from our own site, so
  no request goes to a font company.
- Nothing is shown that the app does not have, such as live classes.

Built in four steps: shared looks, menu and welcome page; student home,
Progress and Me; learning pages; parent and admin pages.

Step 2 (student home, Progress and Me):

- Home has the next step, the week, and what is coming up. Everything
  about progress is on Progress, in closed groups. What a parent can
  see, the student's own choices (ADR-025) and signing out are on Me.
  Exams have their own page, reached from Home.
- What a parent can see is also said in full on Home, where the student
  lands, with a link to Me.
- The next lesson to start (ADR-015) is now looked for first in the
  subject practised most recently. Before, a student working on maths
  was always sent to the first subject in the alphabet. Parents see the
  same suggestion.
