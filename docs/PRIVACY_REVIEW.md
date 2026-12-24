# Privacy Review

Version: 0.25
Status: Draft for the product owner. Not signed off.
Date: 2026-12-24
Scope: the application as built up to M7 (commit `edaecd5`), with
emphasis on the M7 data: exam dates, assessment results and extra time.

## 1. What this review is, and is not

This is an engineering review: what personal data the code collects,
why, where it goes, who can see it, how long it stays and how it is
deleted. It measures the code against UK GDPR principles and the ICO's
Age Appropriate Design Code ("Children's code"). It lists gaps and the
decisions only the product owner can make.

It is not legal advice and does not on its own make the application
compliant. CLAUDE.md section 10 requires privacy and legal compliance
to be validated before real student data is processed. Until section 9
is signed off, that condition is **not met**: only test and emulator
data may be used, and production must not hold real student data.

## 2. Who uses it

- **Parents:** adults with an email and password account. They create
  and manage student accounts. They sign up by invitation, or by
  themselves and wait for the admin's check before they can add a child
  (ADR-027).
- **Admin:** the product owner, in a separate account. Sees parents'
  email addresses, dates and their own notes; nothing about children.
- **Students:** Year 8, so aged 12 or 13. Accounts are created only by a
  linked parent. Students sign in with a username and PIN; they have no
  email address.

## 3. Personal data inventory

All Firestore collections are in `europe-west2` (London) and are
server-only unless stated. No client can write to Firestore
(`firestore.rules`, with rules tests).

| Data                                        | About             | Fields                                                                                                                 | Why                                                               | Who sees it                                                     | Kept until                                                                                                    |
| ------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Parent account (Firebase Auth)              | Parent            | Email, password hash (held by Firebase), role claim                                                                    | Sign-in                                                           | The parent                                                      | The parent deletes their account (DATA_MODEL section 4)                                                       |
| Agreement to the terms (`termsAcceptances`) | Parent            | Version of the terms, that they have parental responsibility, and when they agreed                                     | Proof of the agreement; asking again when terms change            | Nobody in the app                                               | The parent deletes their account                                                                              |
| Families (`families`, ADR-027)              | Parent            | Email address; when invited, signed up and checked; the admin's short note of how they know the parent                 | Checking who the parent is before a child is added                | The admin                                                       | The parent deletes their account, the admin withdraws the invitation or declines, or 90 days unused (ADR-028) |
| `studentProfiles`                           | Student           | Username, display name, year group, created date, last active date                                                     | Identify the student to them and their parent; retention          | The student; linked parents                                     | Student deleted, or 12 months without signing in (ADR-021)                                                    |
| `usernames`, `parentStudentLinks`           | Student, parent   | Username reservation; parent and student IDs                                                                           | Unique usernames; access control                                  | Server; the linked parent                                       | Student deleted                                                                                               |
| `studentCredentials`                        | Student           | PIN hash (peppered scrypt), failed attempts, lockouts                                                                  | Sign-in, brute-force protection                                   | Server only                                                     | Student deleted                                                                                               |
| Student account (Firebase Auth)             | Student           | UID only, role claim; no email or name                                                                                 | Sessions                                                          | Server only                                                     | Student deleted                                                                                               |
| `practiceAttempts`, `questionProgress`      | Student           | Question, objective, right or wrong, help used (hints, worked solution), times                                         | Feedback, mastery, revision, recommendations (ADR-010 to ADR-016) | Student; linked parents (as summaries)                          | Student deleted                                                                                               |
| `examSchedules` (M7)                        | Student           | Subject, topics, date, optional name (60 characters), who added it                                                     | Exam readiness and revision (ADR-017)                             | Student; linked parents                                         | Student deleted                                                                                               |
| `examSettings` (M7)                         | Student           | Whether the student may add exams; **extra time** (0, 25 or 50%) when the parent consented and when the student agreed | ADR-017, ADR-018                                                  | Student (as minutes); linked parents                            | Student deleted                                                                                               |
| `assessments` (M7)                          | Student           | Questions asked, right or wrong per question, start, end and finish times; never the answers typed                     | Timed checks and mock exams (ADR-018)                             | Student (full results); linked parents (titles and scores only) | Student deleted                                                                                               |
| `rateLimits`                                | Device            | HMAC of the IP address, request counts                                                                                 | Abuse protection                                                  | Server only                                                     | Deleted daily after it expires (section 8)                                                                    |
| `aiTutorSettings` (ADR-019)                 | Student           | Whether the parent turned the AI tutor on, when the student agreed, and when it last changed                           | The parent's choice (off by default)                              | Linked parents                                                  | Student deleted                                                                                               |
| `aiUsage` (ADR-019)                         | Student           | A count of AI requests per London day; never answers, prompts or replies                                               | The 20-a-day limit                                                | Server only                                                     | Student deleted; deleted daily from two days after the day (section 8)                                        |
| Session cookie `__session`                  | Parent or student | Firebase session token                                                                                                 | Stay signed in: 5 days for parents, 12 hours for students         | The browser                                                     | Expiry or sign-out                                                                                            |

Not collected: student surname, date of birth, school, email, photo,
location, contacts, free text written by students (answers are marked
and only the result is stored), or reasons for extra time.

Not present in the code today: AI tutoring or any call to an AI
provider, analytics, advertising, third-party scripts, push
notifications, chat between users, and application logging of personal
data (there are no `console` calls in `src`).

## 4. The M7 data in detail

**Exam dates and names.** They say when a student sits an exam and in
which subject. That is low risk on its own. The optional name is free
text typed by a parent or student, so it could hold anything. It is
limited to 60 plain-text characters, is shown only to that student and
their linked parents, and is never sent anywhere else.
The field already asks: "Please don't include names or other personal
details." (corrected in version 0.2; version 0.1 wrongly listed this
as missing).

**Assessment results.** Scores per question and per objective. These are
the same kind of data as practice evidence, which already exists.
Parents see titles and scores, not the questions or answers. That is
proportionate and was decided in ADR-018.

**Extra time.** This is the most sensitive item. Extra time in school
exams is usually an access arrangement, often linked to a special
educational need or disability. The percentage alone could let someone
**infer health or disability information**, which UK GDPR treats as
special category data. The app reduces this risk:

- It stores only the percentage, never a reason.
- Only a linked parent can set it.
- It is shown only to that parent and the student, and never to other
  users or third parties.
- It is deleted with the student.

_Decided (ADR-021, version 0.8):_ extra time is treated as special
category data, and the Article 9 condition is the parent's **explicit
consent**. The parent ticks a consent box before choosing extra time;
the server refuses extra time without it and records when consent was
given. Choosing "None" withdraws consent and removes the setting. Extra
time saved earlier without consent is never applied.

## 5. Children's code: the 15 standards

| #   | Standard                          | Where the app stands                                                                                                         | Gap                                                                                                            |
| --- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | Best interests of the child       | Learning comes first (CLAUDE.md section 2); no ads, no engagement metrics                                                    | Record the assessment in the DPIA (standard 2)                                                                 |
| 2   | Data protection impact assessment | Done (`docs/DPIA.md`), accepted 2026-12-21                                                                                   | **Needed before real data.** This review is input to it                                                        |
| 3   | Age-appropriate application       | All students are Year 8; parent-managed accounts                                                                             | None for this audience                                                                                         |
| 4   | Transparency                      | Notices at `/privacy` and `/privacy/students`, accepted 2026-12-21, with a contact address                                   | **Needed:** a parent privacy notice, plus a short notice students can understand                               |
| 5   | Detrimental use of data           | Data is used only for learning features                                                                                      | None found                                                                                                     |
| 6   | Policies and community standards  | Draft terms at `/terms` and `/terms/students`                                                                                | Needed with the privacy notice                                                                                 |
| 7   | Default settings                  | Student editing of exams off by default; extra time none; no sharing                                                         | None found                                                                                                     |
| 8   | Data minimisation                 | Minimal identity data; answers not stored, only results                                                                      | None found                                                                                                     |
| 9   | Data sharing                      | No sharing beyond processors (section 6)                                                                                     | None found                                                                                                     |
| 10  | Geolocation                       | None collected                                                                                                               | None                                                                                                           |
| 11  | Parental controls                 | Parents see progress, results and exams                                                                                      | Done: the student dashboard says what the parent can see                                                       |
| 12  | Profiling                         | Mastery, readiness and recommendations are profiling for the core service; deterministic and explained (ADR-010 to ADR-016)  | Mention in the privacy notice; document as core-service profiling in the DPIA                                  |
| 13  | Nudge techniques                  | Achievements include a 3-day streak; no notifications or rewards for time spent                                              | Review in the DPIA that streaks do not pressure students; consider wording that never punishes a broken streak |
| 14  | Connected toys and devices        | Not applicable                                                                                                               | None                                                                                                           |
| 15  | Online tools                      | Students can ask their parent to reset a PIN; parents can delete a student, download their data and delete their own account | None                                                                                                           |

## 6. Processors and transfers

| Processor                       | What                                                                                                                      | Where                                                             | To confirm                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Google Firebase: Firestore      | All application data                                                                                                      | `europe-west2` (London)                                           | The Data Processing Terms are accepted in the Firebase project                                                 |
| Google Firebase: Authentication | Parent emails, password hashes, student UIDs                                                                              | Google's infrastructure; this project sets no location for it     | Whether this is a restricted transfer, and the safeguards Google provides                                      |
| Vercel                          | Server functions; request logs and hosting                                                                                | Functions in `lhr1` (London); edge network and logs may be global | Vercel's Data Processing Addendum; log retention; that logs hold no more than request metadata                 |
| GitHub                          | Source code and test fixtures only                                                                                        | Not applicable                                                    | Tests use no production data (CLAUDE.md section 10)                                                            |
| Groq (ADR-019)                  | From step 2: the objective, question, verified answer and explanation, and the student's answer; never who the student is | Groq's infrastructure                                             | No training on inputs (Services Agreement 4.2). **Open:** it says users must be 18 or over (ADR-019 amendment) |
| Cloudflare Workers AI (ADR-019) | As Groq                                                                                                                   | Cloudflare's network                                              | No age limit found in its developer platform terms or AI policy (ADR-019 amendment)                            |

## 7. Security measures already in place

- Server-side authorisation on every read and write. A student ID from
  the client is never trusted; parent access needs a verified link.
- All Firestore access is server-only, and rules tests prove it.
- PINs are peppered and hashed, with lockouts and rate limits. IP
  addresses are stored only as HMACs.
- Sessions are httpOnly cookies, revoked on sign-out everywhere. Students
  get short sessions.
- A student's session starts only from the PIN check. A password added
  to the account through Firebase's public API is refused, so a PIN reset
  closes every way in (security review, 2026-12-24).
- Student deletion removes every record (DATA_MODEL section 4), and
  tests cover it.
- Server errors are logged by type and page only. Next.js's own error
  output is cut down too, because an error's message can hold an ID
  (ADR-024).
- No secrets in frontend code, and no production data in tests.

## 8. Gaps to close before real student data

1. ~~DPIA~~ (drafted in version 0.10; accepted by the product owner
   on 2026-12-21): `docs/DPIA.md`. Its risk 10 is open again with item 9.
   A qualified adviser has not yet been consulted.
2. **Privacy notice and terms:** one for parents and a short one for
   students, both linked from the sign-in pages. _Drafted in version
   0.10:_ `/privacy` and `/privacy/students`, linked from both sign-in
   pages and the footer. The product owner accepted the wording on
   2026-12-21, and gave the contact address shown in the parent notice
   the same day. _Drafted in version 0.13:_ terms of use for parents (`/terms`) and
   students (`/terms/students`), linked from both sign-in pages and the
   footer. _Revised in version 0.15_ after a check against UK law (by
   Claude, not legal advice): agreement is ticked and recorded at sign-up,
   changes are announced on the dashboard, and reasons and 30 days'
   notice were added. Still needed: a **postal address**
   (`providerPostalAddress` in `src/components/privacy/contact.ts`;
   E-Commerce Regulations 2002, regulation 6). The product owner accepted
   the wording of the terms and the changed notices on 2026-12-24.
3. ~~Monitoring notice for students~~ (done in version 0.2): say on the student dashboard
   that their parent can see their progress and results.
4. ~~Lawful basis~~ (decided in version 0.8, ADR-021): see section 9.
   The Article 9 consent for extra time is built (section 4).
5. ~~Retention~~ (decided in version 0.8 and built in 0.9, ADR-021):
   delete a student,
   with all their data, after 12 months without the student signing
   in; from 11 months, warn on the parent's dashboard with a "Keep"
   button that restarts the 12 months. A daily GitHub Actions job
   deletes (docs/ENVIRONMENTS.md section 12).
6. ~~Parent account deletion~~ (done in version 0.7): a parent deletes
   their account, and with it their students, after entering their
   password again (DATA_MODEL section 4).
7. ~~Data export~~ (done in version 0.6): a linked parent downloads a
   student's records as a JSON file from the student's page
   (DATA_MODEL section 4).
8. ~~Rate-limit TTL policy~~ (done in version 0.12): Firestore TTL
   needs billing, so the daily retention job deletes `rateLimits` and
   `aiUsage` records past their `expiresAt` instead
   (docs/ENVIRONMENTS.md section 12).
9. **Processor terms:** the product owner reported every check in
   `docs/PROCESSOR_CHECKLIST.md` done on 2026-12-21. _Reopened in version
   0.14_ for Groq's age rule (item 11).
10. ~~Exam name hint~~: already in place (section 4).
11. **Before AI tutoring reaches students** (ADR-019, approved): a
    separate review of what student data reaches an AI provider
    (AI_STRATEGY section 9; CLAUDE.md section 14). "Why is my answer
    wrong?" (`src/modules/ai-tutor/why-wrong-service.ts`) sends a
    request only when the parent has turned the tutor on and AI keys
    are set; neither is true anywhere yet. Each request carries the
    subject name, objective, question, verified answer and explanation,
    and the student's wrong answer (at most 200 characters), never who
    the student is, and nothing of the reply is stored. "Explain it another
    way" (`src/modules/ai-tutor/explain-service.ts`) has the same
    conditions and sends only the lesson's title, objectives and text:
    no student data at all.
    **Open (2026-12-23):** Groq's terms say users must be 18 or over
    (ADR-019 amendment). Get Groq's written answer, or use Cloudflare
    only, before real students use the tutor. Google Gemini was removed
    for the same reason.
12. ~~Lawful basis for the student's data~~ (decided in version 0.16,
    ADR-022): legitimate interests, not the contract with the parent.
    The product owner accepted `docs/LEGITIMATE_INTERESTS.md` and the
    changed notices on 2026-12-24. Still needed: an adviser's view, including whether a parent's consent is enough for a
    student aged 13.
13. **ICO purpose check** (`docs/ICO_CHECK.md`, version 0.18): the purpose
    is allowed and the Children's code applies. The notices now say how to
    complain to us, a legal duty they missed. The product owner accepted
    that wording on 2026-12-24, and approved asking the student as well as
    the parent before the AI tutor or extra time is used. Parents must now
    confirm their email address (ADR-023), and the student is asked too
    (ADR-025). Parents confirm parental responsibility (ADR-026). Still
    needed: the data protection fee self-assessment. The product owner's
    check of each family is recorded in the admin page (ADR-027).

Items 1, 3 to 8 and 10 are done. Item 9 is open for Groq only,
item 11 is open with it, item 2 needs the postal address, item 12
needs an adviser's view, and item 13 needs the steps it lists.

## 9. Sign-off

Real student data may be processed only after the product owner signs
off this review, with the gaps in section 8 closed or accepted, and
records the decision here.

- Extra time, special category data: **yes**; Article 9 condition:
  the parent's explicit consent (ADR-021, 2026-12-20).
- Lawful basis (ADR-021, 2026-12-20; ADR-022, 2026-12-23):
  - legitimate interests, Article 6(1)(f): the student's account,
    lessons, practice, progress, exams, assessments and the parent's
    view (`docs/LEGITIMATE_INTERESTS.md`);
  - contract with the parent, 6(1)(b): the parent's own account and
    agreement to the terms;
  - legitimate interests, 6(1)(f): rate limits, lockouts, sessions and
    logs;
  - the parent's consent, with the student's agreement (ADR-025),
    6(1)(a): the optional AI tutor.
    A qualified adviser should confirm these before real student data.
- Retention period: **12 months** without the student signing in;
  warned on the parent's dashboard from 11 months, where the parent can
  keep the account for 12 more months (ADR-021, 2026-12-20).
- Wording of the terms of use, privacy notices, DPIA (versions 0.4 to
  0.6) and
  legitimate interests assessment: accepted by the product owner on
  2026-12-24 ("All yes", in a Claude Code session). This is not the
  sign-off of this review.
- Signed off by: _not signed off_ (in section 8, items 2,
  9, 11, 12 and 13 are still open)
