import type { Metadata } from "next";
import Link from "next/link";

import { privacyContactEmail } from "@/components/privacy/contact";
import { DraftNotice } from "@/components/privacy/draft-notice";
import { NoticeSection } from "@/components/privacy/notice-section";
import { PostalAddress } from "@/components/privacy/postal-address";

export const metadata: Metadata = { title: "Privacy notice for parents" };

/**
 * The parent privacy notice (Children's code standard 4; PRIVACY_REVIEW
 * section 8 item 2). Keep it in step with PRIVACY_REVIEW section 3 and
 * docs/DPIA.md.
 */
export default function ParentPrivacyPage() {
  return (
    <article className="flex max-w-prose flex-col gap-4">
      <h1 className="text-3xl font-bold">Privacy notice for parents</h1>
      <DraftNotice />
      <p className="text-lg">
        This notice explains what Year 8 Learning Adventure keeps about you and
        your child, why, who can see it, how long it stays, and your rights.
        There is also a{" "}
        <Link href="/privacy/students" className="underline">
          short notice written for students
        </Link>
        .
      </p>
      <NoticeSection title="Who is responsible">
        <p>
          Andrej Mlynarcik runs Year 8 Learning Adventure and is the data
          controller. To ask about your or your child’s data, or to use any of
          the rights below, email{" "}
          <a href={`mailto:${privacyContactEmail}`} className="underline">
            {privacyContactEmail}
          </a>
          .
        </p>
        <PostalAddress />
      </NoticeSection>
      <NoticeSection title="What we keep">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong>About you:</strong> your email address and password
            (Firebase stores the password securely; we never see it), and which
            version of our terms of use you agreed to, that you confirmed you
            have parental responsibility, and when. We also keep a short note of
            how we know you and when we checked that you are the parent, or your
            invitation if we sent you one. Only the person who runs the service
            sees it, and it is deleted with your account.
          </li>
          <li>
            <strong>About your child:</strong> the username and display name you
            choose, their year group, and when the account was created and when
            they last signed in. We do not ask for a surname, date of birth,
            school, email address, photo or location.
          </li>
          <li>
            <strong>Their PIN</strong>, stored only as a scrambled hash, with
            failed sign-in attempts so we can block guessing.
          </li>
          <li>
            <strong>Learning records:</strong> which questions they answered,
            whether each answer was right, and whether they used a hint or a
            worked solution. We keep the result, not what they typed.
          </li>
          <li>
            <strong>Exams and assessments:</strong> exam dates, subjects and
            optional names; timed checks and mock exam scores.
          </li>
          <li>
            <strong>Extra time,</strong> only if you choose it and tick the
            consent box (see below).
          </li>
          <li>
            <strong>AI tutor:</strong> whether you turned it on, whether and
            when your child agreed, and a count of how many times your child
            used it each day.
          </li>
          <li>
            <strong>Security records:</strong> a scrambled form of the device’s
            internet address, kept for a short time to stop abuse.
          </li>
        </ul>
      </NoticeSection>
      <NoticeSection title="Why, and our lawful basis">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong>To run your own account</strong> (contract with you): your
            sign-in and your agreement to our terms.
          </li>
          <li>
            <strong>To check that you are the parent</strong> (legitimate
            interests): our note about you. The interest is keeping children
            safe.
          </li>
          <li>
            <strong>To help your child learn</strong> (legitimate interests):
            their account, lessons, practice, progress, revision plans, exams,
            assessments and your view of their learning. The interest is your
            child’s learning and your support for it. You or your child can
            object at any time.
          </li>
          <li>
            <strong>To keep the service safe</strong> (legitimate interests):
            sign-in limits, lockouts, sessions and short-lived security records.
          </li>
          <li>
            <strong>With your consent, and your child’s agreement:</strong> the
            AI tutor, which is off until you turn it on, and extra time. Your
            child is asked in plain words, and either of you can say no or stop.
          </li>
        </ul>
        <p>
          The app works out mastery, readiness and suggestions from your child’s
          answers using fixed, explained rules. That helps decide what to
          practise next; it never has legal or similar effects.
        </p>
      </NoticeSection>
      <NoticeSection title="Extra time">
        <p>
          Extra time in exams can show that a child has a special educational
          need or disability, which the law treats as especially sensitive. We
          store only the percentage, never a reason, and only after you tick the
          consent box. Choose “None” at any time to withdraw consent; the
          setting is removed straight away.
        </p>
      </NoticeSection>
      <NoticeSection title="The AI tutor">
        <p>
          The AI tutor is off unless you turn it on. When your child asks for
          help, we send the question, the correct answer and explanation, and
          your child’s answer to an AI provider (Groq or Cloudflare). We never
          send their name, username or anything that says who they are, and we
          do not keep the AI’s reply. You can turn the tutor off at any time.
        </p>
      </NoticeSection>
      <NoticeSection title="Who can see it">
        <p>
          Your child sees their own learning. You, and any other parent linked
          to your child, see their progress, scores and exams. Nobody else can.
          We do not sell data, show adverts or use tracking or analytics tools.
        </p>
        <p>
          Companies that run the service for us: Google Firebase (storage in
          London, and sign-in), Vercel (hosting, with servers in London) and,
          only if you turn the AI tutor on, the AI providers named above. Some
          of them may handle data outside the UK, under the safeguards in their
          data processing terms.
        </p>
      </NoticeSection>
      <NoticeSection title="How long we keep it">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            If your child does not sign in for 12 months, we delete their
            account and all their learning data. From 11 months, your dashboard
            warns you and offers a “Keep” button that restarts the 12 months.
          </li>
          <li>
            You can delete your child’s account, or your own account and your
            children’s, at any time. Deletion is immediate and cannot be undone.
          </li>
          <li>
            If nobody signs up with an invitation within 90 days, we delete it.
            We also delete a parent’s account that has no child and that we have
            not checked, 90 days after its last sign-in.
          </li>
          <li>Security records and daily AI counts expire within days.</li>
        </ul>
      </NoticeSection>
      <NoticeSection title="Your rights">
        <p>
          To use them, email{" "}
          <a href={`mailto:${privacyContactEmail}`} className="underline">
            {privacyContactEmail}
          </a>
          . You can ask to see, correct or delete the data we hold, to restrict
          or object to how we use it, and to receive it in a portable form. You
          can download your child’s records yourself from their page. You can
          withdraw consent at any time without affecting what happened before.
        </p>
      </NoticeSection>
      <NoticeSection title="How to complain">
        <p>
          If you or your child are unhappy with how we use data, tell us at{" "}
          <a href={`mailto:${privacyContactEmail}`} className="underline">
            {privacyContactEmail}
          </a>
          . We will confirm we have your complaint within 30 days, look into it
          without delay, and tell you the outcome. Say if it is urgent, and we
          will look at it first.
        </p>
        <p>
          You can also complain to the Information Commissioner’s Office
          (ico.org.uk).
        </p>
      </NoticeSection>
    </article>
  );
}
