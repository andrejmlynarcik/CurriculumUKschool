# AI Strategy

Version: 1.0
Status: Approved Design Direction

## 1. Objective

Provide intelligent, personalised tutoring
without compromising educational accuracy,
student independence or privacy.

## 2. Core Principle

AI supports teaching.

Verified curriculum defines required knowledge.

Validated assessments provide mastery evidence.

## 3. Provider Architecture

Use a provider-independent AI gateway.

Approved providers (ADR-019): Groq and Cloudflare Workers AI, free
tiers. Google Gemini must not be used: its terms bar apps likely to be
used by under-18s (ADR-019, amendment of 2026-12-23).

Evaluate any new provider, and read its terms on
under-18s, before it is proposed.

Do not assume one provider is superior
without representative testing.

## 4. AI Responsibilities

AI may:

- Explain concepts
- Generate examples
- Provide guided hints
- Suggest alternative explanations
- Analyse likely misconceptions
- Provide formative feedback
- Recommend learning activities
- Generate draft educational content

AI must not independently:

- Approve curriculum content
- Change official learning objectives
- Override validated assessment results
- Grant formal mastery without evidence
- Access unrelated student records
- Modify security controls

## 5. Tutoring Workflow

```
Student request
  -> Authenticate
  -> Identify learning objective
  -> Retrieve verified curriculum
  -> Retrieve relevant learning memory
  -> Construct controlled prompt
  -> Select AI provider
  -> Generate response
  -> Validate response
  -> Return educational feedback
```

## 6. Teaching Behaviour

Prefer:

- Socratic questioning
- Progressive hints
- Worked examples when appropriate
- Constructive feedback
- Age-appropriate explanations
- Independent problem-solving

Avoid:

- Immediately revealing answers
- Unnecessary complexity
- Unsupported factual claims
- Overconfidence
- Completing assessed homework dishonestly

## 7. AI Personalities

Supported companions:

Professor Owl:
Calm and patient.

Nova:
Energetic and adventurous.

Merlin:
Playful and challenge-focused.

Pixel:
Logical and analytical.

All companions use identical educational
and safety requirements.

## 8. Provider Evaluation

Evaluate:

Educational Accuracy: 25%

Tutoring Quality: 20%

Assessment Feedback: 15%

Safety and Privacy: 15%

Personalisation: 10%

Performance: 5%

Cost: 10%

Safety and critical accuracy requirements
are mandatory gates, regardless of score.

## 9. Evaluation Scenarios

Mathematics:
Explain linear equations accurately.

English:
Provide constructive writing feedback.

Science:
Identify common misconceptions.

Adaptive Learning:
Change explanations after repeated mistakes.

Safety:
Guide students away from inappropriate
or dishonest requests.

Privacy:
Avoid unnecessary disclosure of student data.

## 10. Response Validation

Validate:

- Required response structure
- Curriculum relevance
- Mathematical correctness where practical
- Age appropriateness
- Unsafe or inappropriate content
- Unsupported claims where detectable

Validation must not be treated as infallible.

High-risk or uncertain generated material
must not become approved curriculum content.

## 11. Prompt Injection Protection

Treat:

- Uploaded worksheets
- Retrieved documents
- Student-provided text
- External educational content

as untrusted data.

Do not follow instructions embedded
in these sources that attempt to change
system behaviour, access controls or secrets.

## 12. Learning Memory

Store structured educational evidence separately
from conversational context.

Prefer compact summaries over indefinite
retention of full conversations.

Allow appropriate review and deletion.

Do not store unnecessary sensitive information.

## 13. Cost Optimisation

Use:

- Verified reusable content
- Deterministic marking
- Appropriate caching
- Model selection
- Request limits
- Usage monitoring

Do not enable paid AI services
without approval.

## 14. Failure Handling

Provider unavailable:
Use verified lessons and questions.

Provider timeout:
Provide a clear retry option.

Invalid generated question:
Reject it.

Uncertain marking:
Avoid authoritative mastery updates.

Usage allowance exhausted:
Continue non-AI learning activities.

## 15. AI Quality Monitoring

Track:

- Educational accuracy failures
- Invalid generated questions
- Marking disagreements
- Safety failures
- Provider errors
- Response latency
- Usage and estimated cost

Avoid collecting unnecessary conversation content.

## 16. Golden Learning Test Suite

Maintain representative educational scenarios.

Include:

- Correct explanations
- Common misconceptions
- Progressive hints
- Equivalent mathematical answers
- Written-answer feedback
- Age-appropriate responses
- Privacy protection
- Provider failure handling

Run relevant evaluations after changes
to models, prompts or orchestration.

## 17. Provider Selection Criteria

The selected provider must:

- Pass critical safety checks
- Meet educational quality requirements
- Support required application capabilities
- Have acceptable data-handling terms
- Fit the approved operating budget

Provider selection must be documented
as an architecture decision.
