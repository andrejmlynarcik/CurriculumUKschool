# Go-Live Checklist

Version: 0.1
Status: Prepared on 2026-12-24. **Nothing here is approved or started.**
Going live needs the product owner's explicit approval (CLAUDE.md).

"You" is the product owner; "Claude" does the code changes, each as a
pull request. Do the parts in order: a later part can break the site if
an earlier one is missing.

The live site today has no database, so nobody can sign in. The code also
refuses a real Firebase project in production until Part B.

## Part A. Decide (you)

- [ ] **Postal address** for the terms and privacy notice. It will be
      public, so consider a PO box or a mail-forwarding address.
- [ ] **Data protection fee:** do the self-assessment at
      <https://ico.org.uk/fee-checker> and pay if it says so.
- [ ] **AI tutor:** get Groq's written answer on users under 18, use
      Cloudflare only, or go live without the tutor.
- [ ] **Adviser's view** on the legal basis, including whether a parent's
      consent is enough for a student aged 13. Or accept the open point.
- [ ] **Vercel plan:** check that the free plan's terms and daily limits
      fit your use. It is meant for personal, non-commercial projects.
- [ ] **Try everything on the preview site** with test data: sign up, the
      admin check, add a student, a lesson, practice, a timed assessment,
      download the data, delete the student.
- [ ] **Sign off the privacy review** (`PRIVACY_REVIEW.md`, section 9)
      and the DPIA (`DPIA.md`, step 7).
- [ ] **Approve going live**, in words, naming the first families.

## Part B. Prepare the code (Claude, after Part A)

- [ ] Record the sign-off and the approval.
- [ ] Add the postal address; remove "Not in use yet" from the terms and
      privacy pages.
- [ ] Allow a real Firebase project in production
      (`src/shared/config/server-env.ts`), and refuse the test project
      there.
- [ ] Let **Import curriculum** and **Student retention** run against
      production with its own key, keeping the test runs.
- [ ] Add the daily check of the live site's public pages (ADR-024).

## Part C. Create the live database (you)

Follow `ENVIRONMENTS.md` section 7, steps 1 to 6, for a **new** project.

- [ ] New Firebase project, free Spark plan, no billing, Google Analytics
      off.
- [ ] Email/Password sign-in on; Firestore in **europe-west2 (London)**.
      The location can never be changed.
- [ ] Web app and service account key created. Never reuse the test
      project's key.
- [ ] A **new** `PIN_PEPPER`, saved in your password manager. If it is
      lost or changed, every PIN stops working.
- [ ] Public-facing name and email template set (section 7).
- [ ] The live site's address added under **Authentication → Settings →
      Authorised domains**.
- [ ] Security rules and indexes deployed to the new project (section 7,
      step 8, with the new project's ID).
- [ ] Admin account added under **Authentication → Users** (section 14,
      steps 1 and 2).
- [ ] The key saved in GitHub under the name Claude gives in Part B, then
      **Import curriculum** run for the new project: dry run first.

## Part D. Connect and open (you, with Claude checking)

- [ ] In Vercel, turn off automatic release to the live address
      (**Settings → Environments → Production**). Otherwise every merge to
      `main` goes live at once.
- [ ] In Vercel, add these for **Production only**. Part B must be merged
      first, or the build fails:
      `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`,
      `FIREBASE_SERVICE_ACCOUNT_KEY` (Sensitive), `PIN_PEPPER`
      (Sensitive), `PARENT_SIGN_UP_ALLOWLIST`, `ADMIN_EMAIL`,
      `CURRICULUM_SOURCE` = `firestore`, and the AI settings only if
      Part A allows the tutor.
- [ ] Redeploy Production and release that deployment.
- [ ] Open `/admin/sign-in` and confirm the admin address.
- [ ] Sign up as the first parent and record your check.
- [ ] Add the first student, and let them read the student notice.
- [ ] Run **Student retention** as a dry run on the live project. It
      should find nothing to delete.
- [ ] Run the daily check once by hand.

## Part E. Before any family outside your own

- [ ] **Backups** need Firebase's paid Blaze plan (ADR-024): approve the
      current price first. Until then, lost progress can't be recovered.
- [ ] The privacy notices changed first, because a backup keeps deleted
      data for up to 7 more days.

## If something goes wrong

- **A bad release:** Vercel → **Deployments** → the last good one →
  **Instant Rollback**.
- **Close the site quickly:** remove `FIREBASE_PROJECT_ID` from Production
  and redeploy. Nobody can sign in, and no data is deleted.
- **A leaked key:** delete it in Firebase (`ENVIRONMENTS.md` section 11,
  "Keys") and make a new one.
- **Personal data seen by the wrong person:** write down what happened and
  when. If it is likely to put people at risk, the ICO must be told within
  72 hours of you finding out: <https://ico.org.uk/for-organisations/report-a-breach/>.
