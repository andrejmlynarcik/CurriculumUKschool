# Legitimate Interests Assessment

Version: 0.1
Status: Accepted by the product owner on 2026-12-24, who chose this basis
on 2026-12-23 (ADR-022). Not legal advice; a qualified adviser has not confirmed it.
Date: 2026-12-23

UK GDPR Article 6(1)(f) needs three tests before relying on legitimate
interests: a real purpose, a need for the data, and a balance against the
person's own interests, with extra weight when they are a child. This
covers the **student's** learning data: profile, PIN, practice results,
progress, exams, assessments, and the parent's view of them. The facts
are in `docs/PRIVACY_REVIEW.md` and `docs/DPIA.md`.

It does not cover the parent's own account (contract), extra time or the
AI tutor (consent).

## 1. Purpose

- **Whose interests:** the student's, in learning their school
  curriculum; the parent's, in supporting that; the provider's, in
  running the service the family asked for.
- **Not a purpose:** adverts, selling data, or keeping students online
  longer.

## 2. Necessity

- Practice results are needed to show progress and choose what to
  practise next. Without them the service is only a set of pages.
- Less is kept where possible: right or wrong, not what was typed; no
  surname, date of birth, school, email, photo or location.
- Consent was considered. It fits a service badly when refusing it means
  the service cannot work at all.

## 3. Balance

| Question                     | Answer                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Would the student expect it? | Yes: a learning app that remembers answers. The student notice and dashboard say that their parent can see progress             |
| Is the data sensitive?       | Learning results are personal but not special category. Extra time is separate and needs explicit consent                       |
| What harm could follow?      | Feeling watched or judged; discouragement from a weak result; a data breach (DPIA risks 1, 2, 6 and 12)                         |
| Is there an imbalance?       | Yes: the student is 12 or 13, and a parent controls the account                                                                 |
| What protects them?          | Fixed, explained rules; no legal or similar effects; only the family sees it; deletion after 12 months unused; the notices      |
| Can they object?             | Yes: the student or parent can object (both notices say so). We stop unless there is a compelling reason, or delete the account |

**Provisional result:** the student's interests do not override the
purpose, while the protections above stay in place. The student has not
been asked, and an adviser has not checked it.

## 4. Review

Review this when a new use of student data is proposed, when a student or
parent objects, and before the service opens to real students.
