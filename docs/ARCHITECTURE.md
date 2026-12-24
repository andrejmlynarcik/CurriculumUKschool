# Technical Architecture

Version: 1.1
Status: Proposed Implementation Baseline (awaiting product owner approval)

## 1. Architectural Style

Use a modular monolith.

The initial application runs through Next.js
with server-side APIs and managed Firebase services.

Avoid microservices during the MVP.

## 2. Technology Stack

Frontend:

- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS

Backend:

- Next.js server-side APIs

Identity:

- Firebase Authentication

Database:

- Cloud Firestore (region `europe-west2`, London — see ADR-003)

File Storage:

- Firebase Storage when required

Hosting:

- Vercel

AI:

- Provider-independent gateway

Curriculum:

- Cloud Firestore as the authoritative, versioned store (see ADR-002)
- JSON and Markdown in Git as authoring and seed input

Testing:

- Vitest
- React Testing Library
- Playwright

Tooling:

- npm (package manager)
- Node.js 22 LTS

## 3. Application Modules

Identity:
Authentication and authorisation.

Curriculum:
Subjects, topics, lessons and objectives.

Assessment:
Question selection, answer validation and marking.

Adaptive Learning:
Mastery, prerequisites and revision scheduling.

AI Tutor:
Guided explanations and conversational learning.

Learning Memory:
Educational history and personalisation.

Gamification:
XP, achievements and missions.

Learning Analytics:
Progress and exam readiness.

Parent Portal:
Linked student monitoring and controls.

## 4. Dependency Rules

Domain modules must not directly depend
on Firebase SDK implementations.

Infrastructure adapters implement
domain repository interfaces.

AI provider SDKs must remain behind
the AI gateway.

UI components must not directly modify
mastery or assessment records.

All authoritative progress updates
must be validated server-side.

These rules are enforced by ESLint
import restrictions where practical.

## 5. Suggested Directory Structure

```
src/
  app/
    student/
    parent/
    admin/            (admin sign-in and page; ADR-027)
    api/
  components/
    dashboard/
    curriculum/
    assessment/
    tutor/
    gamification/
  modules/
    identity/
    curriculum/
    assessment/
    adaptive-learning/
    ai-tutor/
    learning-memory/
    gamification/
    learning-analytics/
    parent-portal/
  infrastructure/
    firebase/
    ai-providers/
    repositories/
  shared/
    types/
    validation/
    utilities/
```

## 6. Core Data Entities

User:
Identity and role information.

StudentProfile:
Student-specific settings.

ParentStudentLink:
Authorised family relationship.

Subject:
Curriculum subject.

Topic:
Curriculum topic.

LearningObjective:
Specific measurable learning outcome.

Lesson:
Approved educational content.

Question:
Assessment item.

AssessmentAttempt:
Recorded student response and outcome.

MasteryRecord:
Evidence-based mastery state.

RevisionSchedule:
Recommended future revision.

LearningMemory:
Educational personalisation data.

Achievement:
Gamification reward.

AISession:
Controlled tutoring session metadata.

## 7. Data Design Rules

Use stable entity identifiers.

Store curriculum version references
with assessment attempts.

Keep academic evidence separate
from gamification rewards.

Avoid storing unnecessary personal data.

Use server-generated timestamps
for authoritative events.

Design for future multi-student support.

Curriculum documents in Firestore carry
a version number; earlier versions are
archived, never overwritten.

## 8. Authentication

Use Firebase Authentication.

Initial onboarding is parent-managed.
Unless an admin is set up (ADR-027),
parent accounts are invitation-only: an email
allowlist (ADR-009).

A new parent must confirm their email address before the server gives
them the parent role or a session (ADR-023).

Students sign in with a username and PIN
(see ADR-001). The server verifies the PIN
hash and issues a Firebase custom token.
Google and other providers may be linked
to the same account later.

PIN sign-in must be rate-limited, with
temporary lockout after repeated failures.
Only a linked parent may reset a PIN.

Student access must be restricted
to the student's own records.

Parent access must require a verified
parent-student relationship.

Administrator access must be explicit.

Authorisation must be enforced server-side.

Data access (ADR-006): the browser may read
the signed-in user's own data directly from
Firestore under security rules; all writes
go through server APIs using the Admin SDK.
Sessions (ADR-007): an HttpOnly session
cookie created from a fresh Firebase ID
token, and a server-set `role` claim
(`parent`, `student` or `admin`) on every account.
The `admin` role counts only while the account's
confirmed address is `ADMIN_EMAIL` (ADR-027), and
gives no access to students' records.

Protected pages (`src/infrastructure/auth/access.ts`):
every dashboard page calls `requireRole` and,
for a student's data, `requireStudentAccess`.
Both read the verified session cookie, never
an ID from the client. A missing or wrong role
redirects to that role's sign-in page; a student
the user may not access returns "not found", so
the page does not reveal whether it exists.

## 9. AI Architecture

```
Student request
  -> Authentication
  -> Learning context
  -> Verified curriculum retrieval
  -> Relevant learning memory
  -> AI orchestration
  -> Provider gateway
  -> Response validation
  -> Student response
```

Provider implementations must be interchangeable.

The AI gateway must support:

- Timeouts
- Error handling
- Usage tracking
- Response validation
- Safe fallback behaviour

## 10. Assessment Architecture

```
Assessment request
  -> Objective selection
  -> Question selection
  -> Student response
  -> Answer validation
  -> Feedback
  -> Evidence recording
  -> Mastery update
```

Prefer deterministic marking.

AI-generated questions require validation
before contributing to formal mastery.

## 11. Learning Memory

Maintain separate categories:

Learning Evidence:
Assessment results and mastery history.

Personalisation Memory:
Knowledge gaps and effective explanations.

Conversation Context:
Relevant tutoring history.

Conversation retention must be configurable.

Learning evidence must remain portable
between AI providers.

## 12. API Design

Use versioned API routes.

Initial endpoints:

- GET /api/v1/curriculum/topics
- GET /api/v1/lessons/:id
- POST /api/v1/assessments/start
- POST /api/v1/assessments/submit
- POST /api/v1/tutor/message
- GET /api/v1/progress
- GET /api/v1/missions
- GET /api/v1/parent/overview

All protected endpoints require authentication
and server-side authorisation.

Validate request and response schemas.

## 13. PWA Architecture

Support:

- Responsive layouts
- Installable application
- Application manifest
- Appropriate service-worker caching
- Offline access to selected approved content

Do not cache sensitive student information
without an explicit security design.

Offline assessment submissions require
a defined synchronisation strategy.

## 14. Environments

Development:
Local Next.js and Firebase Emulators.

Preview:
Vercel Preview and isolated test Firebase.

Production:
Vercel Production and Firebase Production.

Never copy production student data
into test environments.

## 15. Observability

Monitor:

- Application errors
- API failures
- AI provider failures
- Assessment validation failures
- Authentication failures
- Performance
- AI usage and cost

Avoid logging student answers,
conversation content or personal information
unless specifically justified and protected.

## 16. Failure Handling

AI unavailable:
Continue with verified lessons and quizzes.

Database unavailable:
Show a clear error and avoid false success messages.

Assessment validation fails:
Do not update mastery.

Network unavailable:
Offer approved offline functionality.

Usage limit reached:
Disable expensive AI operations gracefully.

## 17. Scalability

Initially support one family.

Design data ownership and access controls
to support multiple families later.

Do not introduce distributed infrastructure
until justified by actual requirements.

## 18. Architecture Review Triggers

Review architecture when:

- Introducing a new AI provider
- Adding another school year
- Supporting multiple families
- Introducing payments
- Changing authentication
- Adding native mobile applications
- Changing persistence technology
