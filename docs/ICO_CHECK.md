# ICO Purpose Check

Version: 0.5
Status: Draft for the product owner. Not legal advice.
Date: 2026-12-24

This checks what Year 8 Learning Adventure is for, and how it uses
personal data, against the ICO's published guidance. Claude read the ICO
pages listed at the end on 2026-12-24. A qualified adviser has not
checked it. It adds to `docs/PRIVACY_REVIEW.md` and does not sign it off.

## 1. The purpose

The service helps a Year 8 student learn their school subjects, and lets
their parent support them. Student data is used to run the account, mark
answers, show progress, choose what to practise next and plan revision.
It is not used for adverts, sale, product research or keeping students
online longer.

**Result: the purpose is allowed.** Nothing in the guidance read stops a
learning service for children. It sets conditions on how it is run.

## 2. Which rules apply

- **UK GDPR: assume yes.** Purely personal or household use is outside
  it. A parent using this only for their own child might be. An app on
  the open web with accounts for other families is not a safe fit, so the
  project works as if the law applies in full.
- **Children's code: yes, once open to families.** The ICO applies it to
  learning services that children reach directly on the web, including
  free and non-profit ones. The exception is for services run only on a
  school's instructions, which this is not.
- **Data (Use and Access) Act 2025: yes.** Services likely to be used by
  children must take their needs into account when designing how data is
  used. The ICO says following the Children's code should already satisfy
  this. Every organisation must also have a data protection complaints
  process, with no exemptions.

## 3. Results

| Rule                             | Finding                                                                                                                                         | Result      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Clear, stated purposes           | Both privacy notices say why data is used; the parent notice gives a lawful basis for each use                                                  | Met         |
| No new use without a check       | Each new use needs an ADR and a DPIA update (DPIA step 4)                                                                                       | Met         |
| DPIA for a children's service    | Written and accepted (`docs/DPIA.md`)                                                                                                           | Met         |
| Lawful basis for learning data   | Legitimate interests, which the ICO names as an option for children's data if their interests get extra weight (`docs/LEGITIMATE_INTERESTS.md`) | Met, note 1 |
| Only the data needed             | No surname, date of birth, school, photo or location; results kept, not answers                                                                 | Met         |
| Complaints to us, not only ICO   | The notices named only the ICO. Corrected with this check: they now say how to complain to us and when we reply                                 | Corrected   |
| Children told about their rights | The student notice did not mention seeing, correcting or deleting data, or complaining. Corrected with this check                               | Corrected   |
| Consent for optional extras      | See section 4                                                                                                                                   | **Open**    |
| Parental responsibility          | See section 4                                                                                                                                   | **Open**    |
| Data protection fee              | See section 5                                                                                                                                   | **Open**    |

Note 1: PRIVACY_REVIEW section 8 item 12 still asks for an adviser's
view.

## 4. Consent: two open points

Consent is used only for the AI tutor and extra time.

1. **Age 13.** Where an online service relies on consent, a child of 13
   or over can give their own; under 13, a person with parental
   responsibility must give or authorise it. Year 8 students are 12 or
   13, the app does not know which, and only the parent is asked.
   **Proposal:** keep the parent's choice and also ask the student to
   agree in plain words before first use. That covers both ages without
   collecting a date of birth. _Approved by the product owner on
   2026-12-24, for the AI tutor and extra time. Built (ADR-025)._
2. **Under 13.** The provider must make reasonable efforts to check that
   the adult has parental responsibility. Today the only check is that
   the product owner invited the email address and, now, that the parent
   says so. **Proposal:** for a few
   invited families the product owner knows, record that check; the
   parent also confirms it at sign-up; and email addresses are verified
   (ADR-023, approved and built). Opening to the public needs a stronger
   check. The parent's confirmation is built (ADR-026). The product owner
   records their own check of each family on the admin page, and a family
   that signs up without an invitation can't add a child before it
   (ADR-027).

## 5. The data protection fee

Controllers pay unless every use is exempt. The lowest tier, for up to
10 staff or a small turnover, is £52 a year (£5 less by direct debit).

- Personal or family use only is exempt, but does not fit once other
  families join.
- "Not-for-profit purposes" is also on the list. This check did not
  confirm whether it can cover one person running a free app.

Expect to pay £52 before other families join. The ICO's self-assessment
gives the answer; the product owner should complete it and keep the
result: <https://ico.org.uk/fee-checker>

## 6. Handling a complaint

For the product owner, who reads the contact address:

1. Accept it however it arrives. It need not use a form or legal words.
2. Acknowledge it within 30 days (aim for 3).
3. Look into it without undue delay, and tell the person how it is going.
4. If it comes from a student, answer in plain words. Deal first with
   anything urgent or about their safety.
5. If someone writes for another person, check they are allowed to.
6. Tell them the outcome, and that they can go to the ICO.
7. Keep a dated note of the complaint and what was done, outside this
   repository.

## 7. Sources

All on ico.org.uk, read on 2026-12-24:

- Services covered by the Children's code
- The Children's code and education technologies (edtech)
- How do the lawful bases apply to children's personal information?
- Principle (b): Purpose limitation (updated 23 March 2026)
- How to deal with data protection complaints (updated 8 May 2026)
- Guide to the data protection fee, and its exemptions
- Data (Use and Access) Act 2025: what it means for organisations
  (search extract only)
- A guide to the data protection exemptions (search extract only)

The ICO's June 2026 report on 28 school learning providers ("Edtech
examined") was found but not read in full.
