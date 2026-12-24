# Data Protection Impact Assessment

Version: 0.7
Status: Version 0.6 was accepted by the product owner on 2026-12-24.
Version 0.7 adds deletion of unused invitations and accounts (ADR-028)
and is not accepted yet. Not legal advice.
Real student data still needs PRIVACY_REVIEW section 9 signed off.
Date: 2026-12-24
Follows: the ICO's DPIA template (steps 1 to 7). The facts come from
`docs/PRIVACY_REVIEW.md` (version 0.9), which this assessment relies on
and does not repeat in full.

A DPIA is required: the service processes children's data, profiles
their learning, and may process special category data (extra time).
Children's code standard 2 requires one.

## Step 1. Why a DPIA is needed

Year 8 Learning Adventure is an online learning service for students
aged 12 and 13 in England. It stores each student's answers as right or
wrong, works out mastery and exam readiness, and shows parents their
child's progress. Three things make a DPIA necessary:

- the data subjects are children (ICO list of processing likely to
  result in high risk: "processing children's data for profiling or
  offering online services directly to them");
- learning is profiled to choose what to practise next;
- extra time may reveal a special educational need or disability.

## Step 2. The processing

**Nature.** Parents register with an email and password. They create
student accounts (username, display name, PIN). Students learn, practise
and sit timed checks; the server marks answers and keeps only the
result. Deterministic rules turn results into mastery, revision dates,
readiness and recommendations (ADR-010 to ADR-016). Parents can set exam
dates, extra time (with explicit consent) and the optional AI tutor. All
data is held in Firestore in London and only the server can read or
write it. Deletion is automatic after 12 months without the student
signing in (ADR-021) and on request at any time.

**Scope.** The data is listed in PRIVACY_REVIEW section 3. Special
category data: extra time only, as an inference. The service starts
with one family; growth is by invitation, or by parents who sign up and wait for the
product owner's check before they can add a child (ADR-027).
Data is kept while the student uses the service, and for at most 12
months after their last sign-in.

**Context.** Parents control everything; students cannot create accounts
or change settings that matter. Students would expect their parent to
see their progress, and the student dashboard says so. Children are a
vulnerable group. No known security flaws are open. The Children's code
applies.

**Purposes.** Help the student learn their school curriculum and give
the parent a view of that learning. No adverts, no sale of data, no
engagement metrics.

## Step 3. Consultation

- **Product owner and parent of the first student:** decisions recorded
  in ADR-017 to ADR-021.
- **Students:** none yet. _Proposed:_ ask the first student to read the
  student privacy notice (`/privacy/students`) and say what is unclear.
- **Qualified adviser:** not yet consulted. Recommended before real
  student data, to confirm the lawful bases and the Article 9 condition.
- **Processors:** their published terms only (see
  `docs/PROCESSOR_CHECKLIST.md`).

## Step 4. Necessity and proportionality

- **Lawful basis** (ADR-021, ADR-022): legitimate interests for the
  student's data (`docs/LEGITIMATE_INTERESTS.md`) and for security;
  contract for the parent's own account; consent for the AI tutor;
  explicit consent (Article 9(2)(a)) for extra time. The student must
  also agree before either is used (ADR-025).
- **Minimisation:** no surname, date of birth, school, email, photo or
  location for students; answers are not stored, only results; IP
  addresses are stored only as HMACs; no reason for extra time.
- **Checking parents:** the product owner keeps the parent's email
  address, dates and a short note of how they know them, to check
  parental responsibility (legitimate interests; ADR-026, ADR-027). The
  admin account can't see children's data.
- **Accuracy:** parents can correct names and settings; results are
  marked deterministically.
- **Retention:** 12 months after the student's last sign-in, with a
  warning and a "Keep" button from 11 months; unused invitations
  and unchecked accounts for 90 days (ADR-028); short-lived security data.
- **Rights:** parents can see everything, download a student's records,
  delete a student or their whole account; the privacy notices explain
  the rights and how to complain to us and to the ICO.
- **Processors and transfers:** Google Firebase, Vercel and, with
  consent, AI providers. Their terms are listed for checking in
  `docs/PROCESSOR_CHECKLIST.md`.
- **Function creep:** each new use of data needs an ADR and an update to
  this assessment.

## Step 5. Risks

Likelihood: remote, possible or probable. Severity: minimal, significant
or severe. Overall: low, medium or high.

| #   | Risk                                                                                       | Likelihood | Severity    | Overall |
| --- | ------------------------------------------------------------------------------------------ | ---------- | ----------- | ------- |
| 1   | Someone signs in as a student by guessing a PIN                                            | Possible   | Significant | Medium  |
| 2   | A parent sees another family's child (broken access control)                               | Remote     | Severe      | Medium  |
| 3   | Extra time reveals a special educational need to someone other than the parent and student | Remote     | Severe      | Medium  |
| 4   | Free text (exam names, AI questions) holds personal details                                | Possible   | Significant | Medium  |
| 5   | An AI provider keeps or trains on what is sent                                             | Probable   | Minimal     | Low     |
| 6   | Profiling (mastery, readiness) discourages a student or is wrong                           | Possible   | Significant | Medium  |
| 7   | Streaks and badges pressure a student to use the app (Children's code standard 13)         | Possible   | Minimal     | Low     |
| 8   | Data is kept after the family stops using the service                                      | Possible   | Significant | Medium  |
| 9   | Automatic deletion removes a student who is still wanted                                   | Possible   | Significant | Medium  |
| 10  | Processor or transfer terms do not give the safeguards UK GDPR needs                       | Possible   | Significant | Medium  |
| 11  | Parents and students do not understand what is kept                                        | Possible   | Significant | Medium  |
| 12  | A leaked secret (service account key, PIN pepper) exposes all data                         | Remote     | Severe      | Medium  |

## Step 6. Measures

| #   | Measures (in place unless marked)                                                                                                                                                  | Effect     | Residual | Approved |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------- | -------- |
| 1   | Peppered scrypt PIN hashes, lockouts, IP rate limits; 12-hour student sessions; parents reset PINs                                                                                 | Reduced    | Low      |          |
| 2   | Server-side checks of the parent–student link on every request; client IDs never trusted; Firestore closed to clients; rules and route tests                                       | Reduced    | Low      |          |
| 3   | Percentage only, no reason; explicit consent with date; visible only to the linked parent and student; withdraw by choosing "None"; deleted with the student                       | Reduced    | Low      |          |
| 4   | Exam names limited to 60 characters with a "no personal details" hint, visible only in the family; AI answers limited to 200 characters and never linked to the student's identity | Reduced    | Low      |          |
| 5   | AI off by default; parent consent; no identity sent; replies not stored; Google Gemini removed (2026-12-23)                                                                        | Accepted   | Low      |          |
| 6   | Deterministic, explained rules (ADR-010 to ADR-016); XP never counted as mastery; wording that encourages. _Proposed:_ ask the first student how the readiness labels feel         | Reduced    | Low      |          |
| 7   | No notifications; no reward for time spent; a broken streak is not punished. _Proposed:_ confirm the streak wording never scolds                                                   | Reduced    | Low      |          |
| 8   | Deletion after 12 months without a student sign-in, daily (ADR-021); parents can delete at any time                                                                                | Eliminated | Low      |          |
| 9   | Warning from 11 months on the parent dashboard with a "Keep" button; the job re-checks each student before deleting; dry runs. _Not built:_ email warnings (need a provider)       | Reduced    | Low      |          |
| 10  | The product owner reported each processor's terms checked on 2026-12-21 (`docs/PROCESSOR_CHECKLIST.md`). _Open:_ Groq's terms say users must be 18 or over                         | Reduced    | Medium   |          |
| 11  | Draft privacy notices for parents (`/privacy`) and students (`/privacy/students`), linked from sign-in pages and the footer. Accepted 2026-12-21 and, as changed, 2026-12-24       | Reduced    | Low      |          |
| 12  | Secrets only in Vercel and GitHub settings, never in the frontend or the repository; separate test and production projects; production not yet in use                              | Reduced    | Low      |          |

## Step 7. Sign-off

| Item                            | Name / date                                  | Notes                                                                                          |
| ------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Measures approved by            | Andrej Mlynarcik (product owner), 2026-12-24 | Accepted as written (version 0.4)                                                              |
| Residual risks approved by      | Andrej Mlynarcik (product owner), 2026-12-24 | Accepted as assessed (version 0.4), including risk 10 at medium; Groq's age rule is still open |
| Advice from a qualified adviser | _not yet sought_                             | Recommended on lawful bases and Article 9                                                      |
| Decision on proceeding          | _not yet_                                    | Real student data only after this and PRIVACY_REVIEW section 9 are signed off                  |

Review this assessment again before AI tutoring reaches students
(PRIVACY_REVIEW section 8 item 11), and whenever an ADR changes what
data is collected.
