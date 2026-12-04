# Product Requirements Document

Product: Year 8 Learning Adventure
Version: 1.0
Status: Approved Product Baseline
Owner: Andrej Mlynarcik

## 1. Product Vision

Create an AI-powered educational platform that
helps Year 8 students develop knowledge,
understanding and confidence across school subjects.

The application combines personalised tutoring,
adaptive learning, gamification and exam preparation.

## 2. Target Audience

Primary:

- Year 8 students in England
- Initially one student aged approximately 12–13

Secondary:

- Parents and guardians

Future:

- Additional families
- Additional school years
- Teachers and schools

## 3. Product Goals

G1: Comprehensive curriculum coverage.

G2: Improved conceptual understanding.

G3: Effective knowledge retention.

G4: Personalised learning progression.

G5: Strong preparation for school assessments.

G6: Enjoyable and sustainable engagement.

G7: Meaningful parental visibility.

G8: Safe and privacy-conscious operation.

## 4. Core User Experience

The student accesses a Smart Hybrid Dashboard.

The dashboard includes:

- Today's recommended learning missions
- Subject learning worlds
- AI learning companion
- Progress indicators
- Achievements
- Upcoming assessments

The interface supports:

Adventure Mode:
Gamified learning.

Focus Mode:
Distraction-free studying.

Exam Mode:
Independent timed assessments.

AI Tutor Mode:
Conversational teaching.

## 5. Curriculum Requirements

The platform must support:

1. Mathematics
2. English
3. Biology
4. Chemistry
5. Physics
6. History
7. Geography
8. Computing
9. Languages
10. Art
11. Design and Technology
12. Music
13. Physical Education
14. Religious Education
15. PSHE

Initial MVP focus:

- Mathematics
- English
- Science (Biology, Chemistry, Physics)

First vertical slice:

Mathematics -> Algebra -> Solving Linear Equations.

Year 8 curriculum sequencing must be configurable
to match the student's school.

## 6. Learning Requirements

Each topic must provide:

- Learning objectives
- Prerequisite knowledge
- Explanations
- Worked examples
- Interactive exercises
- Multiple difficulty levels
- Common misconceptions
- Assessment questions
- Revision materials
- Mastery criteria

## 7. AI Tutor Requirements

The tutor must:

- Explain concepts clearly
- Ask guiding questions
- Provide progressive hints
- Detect likely misconceptions
- Adapt explanations
- Encourage independent thinking
- Provide constructive feedback
- Support different presentation formats

Students can choose mentor personalities.

Initial personalities:

- Professor Owl
- Nova
- Merlin
- Pixel

Personality must not affect educational accuracy.

## 8. Adaptive Learning

Support three learning paths:

School Path:
Current classroom topics.

Mastery Path:
Knowledge gaps and revision.

Discovery Path:
Optional advanced learning.

Adaptive decisions must use assessment evidence.

## 9. Assessment Requirements

Support:

- Knowledge checks
- Topic quizzes
- Unit assessments
- Timed tests
- Mock examinations
- Cross-curricular projects
- Delayed-recall assessments

Assessment results must distinguish
independent performance from assisted performance.

## 10. Gamification Requirements

Support:

- XP
- Levels
- Achievements
- Missions
- Learning worlds
- Boss battles
- Avatar customisation

Rewards should recognise:

- Improvement
- Persistence
- Independent thinking
- Demonstrated mastery

Gamification must not encourage excessive
screen time or punish missed days.

## 11. Parent Requirements

Parents must be able to:

- View linked student progress
- Review assessment performance
- Identify knowledge gaps
- Manage learning goals
- Add examination dates
- Upload school materials
- Manage privacy settings
- Review learning recommendations

## 12. Learning Analytics

Track:

- Curriculum coverage
- Knowledge mastery
- Long-term retention
- Independent problem-solving
- Assessment readiness
- Learning progress
- Engagement

Analytics must distinguish observed evidence
from estimated readiness.

## 13. Non-Functional Requirements

Security:
Secure authentication and authorisation.

Privacy:
Minimal collection and controlled retention.

Accessibility:
Keyboard support, readable layouts,
appropriate contrast and reduced motion.

Performance:
Responsive learning interactions.

Reliability:
Graceful handling of service failures.

Maintainability:
Modular, testable application components.

Cost:
Free-tier-first infrastructure.

## 14. MVP Scope

Included:

- Student and parent authentication
- Student dashboard
- Initial curriculum content
- Interactive lessons
- Verified quizzes
- Basic AI tutoring
- Progress tracking
- Basic adaptive learning
- Basic gamification
- Parent progress overview

Deferred:

- Complete Year 8 curriculum
- Advanced learning worlds
- Voice tutoring
- Native mobile applications
- Advanced analytics
- Commercial platform features

## 15. Product Success Criteria

Educational:

- Students demonstrate improved understanding.
- Knowledge gaps can be identified.
- Revision recommendations use actual evidence.
- Assessment feedback is accurate and useful.

Technical:

- Secure access
- Persistent progress
- Reliable assessment marking
- Responsive PWA
- Passing critical automated tests

Experience:

- Students can navigate independently.
- Learning is age-appropriate.
- Parent insights are understandable.
- Gamification supports rather than distracts.

## 16. Key Product Risks

- Curriculum gaps
- Incorrect AI explanations
- Inconsistent assessment marking
- Student privacy
- Excessive AI costs
- Overly complex gamification
- Inaccurate mastery estimates

These risks must be addressed through
architecture, validation and testing.

## 17. Product Completion Principle

The platform is not considered curriculum-complete
merely because all subject names are present.

Completion requires validated coverage
of required learning objectives.

Exam readiness must be supported by
representative assessment evidence.

The platform cannot guarantee examination success.
