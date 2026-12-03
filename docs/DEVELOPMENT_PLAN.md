# Development Plan

Version: 1.0
Strategy: Architecture-first, incremental development

## 1. Delivery Principles

- Build small, testable increments.
- Prefer working vertical slices.
- Validate educational functionality early.
- Keep infrastructure costs low.
- Maintain automated quality gates.
- Avoid premature optimisation.

## 2. Milestones

M1: Project Foundation

M2: Algebra Forest Learning Experience

M3: AI Tutor Integration

M4: Adaptive Learning and Gamification

M5: Parent Dashboard and Learning Analytics

M6: Curriculum Expansion

M7: Exam Preparation and Advanced Features

## 3. M1 - Project Foundation

### M1-01 Repository Setup

Tasks:

- Initialise repository
- Configure TypeScript
- Configure linting
- Establish directory structure
- Add documentation
- Configure Git ignore rules

Acceptance:

- Project builds
- Type checking passes
- Linting passes
- Repository documentation exists

### M1-02 Frontend Foundation

Tasks:

- Initialise Next.js
- Configure Tailwind CSS
- Implement responsive layout
- Add navigation
- Configure PWA metadata

Acceptance:

- Application runs locally
- Desktop and mobile layouts work
- Navigation is accessible

### M1-03 Firebase Foundation

Tasks:

- Configure Firebase SDK
- Configure Firebase Emulators
- Establish repository interfaces
- Create initial security rules
- Add security rule tests

Acceptance:

- Emulator integration works
- Unauthorised access is denied
- Domain logic remains infrastructure-independent

### M1-04 Environments

Tasks:

- Configure development environment
- Configure preview environment
- Configure production environment
- Document environment variables

Acceptance:

- Environment isolation works
- Secrets remain protected
- Production data is not used in tests

### M1-05 Authentication

Tasks:

- Implement parent authentication
- Implement student onboarding
- Establish parent-student relationship
- Add role-based access controls

Acceptance:

- Authentication works
- Authorisation is enforced
- Cross-student access is denied

### M1-06 Testing and CI/CD

Tasks:

- Configure Vitest
- Configure component testing
- Configure Playwright
- Configure GitHub Actions
- Configure Vercel previews

Acceptance:

- Automated checks execute
- Failed critical tests block merging
- Preview deployment works

### M1-07 Curriculum Foundation

Tasks:

- Define curriculum schemas
- Create stable objective IDs
- Add content validation
- Establish Markdown structure
- Create initial algebra metadata

Acceptance:

- Curriculum metadata validates
- Lessons reference objectives
- Questions reference objectives
- Content versions are traceable

### M1-08 Navigation

Tasks:

- Student dashboard shell
- Parent dashboard shell
- Subject navigation
- Learning world navigation

Acceptance:

- Navigation works
- Responsive layout works
- Protected routes enforce authorisation

## 4. M1 Definition of Done

- Application runs locally
- Automated checks pass
- Firebase Emulators work
- Authentication foundation works
- Student data isolation is tested
- Preview deployment is available
- Curriculum schemas validate
- Documentation is current

## 5. M2 - Algebra Forest

Implement:

- Linear equation lessons
- Verified practice questions
- Deterministic marking
- Learning objective tracking
- Basic progress persistence

Acceptance:

A student can complete a validated algebra
lesson and assessment independently.

## 6. M3 - AI Tutor

Implement:

- AI provider interface
- Initial provider adapter
- Verified curriculum retrieval
- Guided tutoring
- Response validation
- Usage controls

Acceptance:

The tutor can provide accurate, age-appropriate
assistance without exposing secrets.

## 7. M4 - Adaptive Learning

Implement:

- Mastery records
- Prerequisite checks
- Difficulty progression
- Revision scheduling
- XP and achievements

Acceptance:

Recommendations use assessment evidence.

XP remains separate from mastery.

## 8. M5 - Parent Dashboard

Implement:

- Linked student overview
- Subject progress
- Assessment history
- Knowledge gap summaries
- Basic learning recommendations

Acceptance:

Parents can view only authorised
student information.

## 9. M6 - Curriculum Expansion

Expand to:

- Additional mathematics topics
- English
- Biology
- Chemistry
- Physics

Then progressively add remaining subjects.

Expansion requires curriculum quality checks.

## 10. M7 - Exam Preparation

Implement:

- Exam schedules
- Topic-based revision
- Timed assessments
- Mock examinations
- Exam readiness indicators
- Parent revision insights

## 11. Testing Strategy

Unit tests:
Domain calculations and validation.

Integration tests:
Database and API interactions.

End-to-end tests:
Student and parent journeys.

Security tests:
Authentication and data isolation.

Curriculum tests:
Schema and objective coverage.

AI evaluations:
Tutoring accuracy and safety.

## 12. Release Policy

A release requires:

- Passing critical tests
- No unresolved critical security issues
- Successful preview validation
- Updated documentation
- Product owner approval for production

## 13. Task Completion Report

Every completed task must report:

- Implementation summary
- Files changed
- Tests executed
- Test results
- Security considerations
- Cost implications
- Known limitations
- Recommended next task
