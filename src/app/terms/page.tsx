import type { Metadata } from "next";
import Link from "next/link";

import { privacyContactEmail } from "@/components/privacy/contact";
import { DraftNotice } from "@/components/privacy/draft-notice";
import { NoticeSection } from "@/components/privacy/notice-section";
import { PostalAddress } from "@/components/privacy/postal-address";
import { currentTerms } from "@/modules/identity/terms";

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/London",
});

export const metadata: Metadata = { title: "Terms of use for parents" };

/**
 * Terms of use (Children's code standard 6; PRIVACY_REVIEW section 8
 * item 2). Keep them in step with the privacy notices and the student
 * version, and follow src/modules/identity/terms.ts when they change.
 */
export default function ParentTermsPage() {
  return (
    <article className="flex max-w-prose flex-col gap-4">
      <h1 className="text-3xl font-bold">Terms of use for parents</h1>
      <DraftNotice />
      <p className="text-lg">
        These terms explain how Year 8 Learning Adventure may be used. You agree
        to them by ticking the box when you create your account. There is also a{" "}
        <Link href="/terms/students" className="underline">
          short version for students
        </Link>
        , and our{" "}
        <Link href="/privacy" className="underline">
          privacy notice
        </Link>{" "}
        explains what we keep and why.
      </p>
      <p>
        These terms apply from{" "}
        {dayFormat.format(new Date(currentTerms.effectiveFrom))}.
      </p>

      <NoticeSection title="Who runs the service">
        <p>
          Andrej Mlynarcik runs Year 8 Learning Adventure. Contact:{" "}
          <a href={`mailto:${privacyContactEmail}`} className="underline">
            {privacyContactEmail}
          </a>
          .
        </p>
        <PostalAddress />
      </NoticeSection>

      <NoticeSection title="Who can use it">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            Parent accounts are for adults with parental responsibility for the
            child. We check who you are before you can add a child, and we may
            say no.
          </li>
          <li>
            Only a parent can create a student account, for a child in Year 8 in
            England. Children cannot sign up themselves.
          </li>
          <li>
            You are responsible for your child’s account and for helping them
            use the service sensibly.
          </li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Keeping accounts safe">
        <ul className="list-disc space-y-1 pl-6">
          <li>Keep your password, and your child’s PIN, private.</li>
          <li>
            Don’t let anyone else use your account. Your child should be the
            only person using theirs.
          </li>
          <li>
            If you think someone else knows a password or PIN, change it and
            tell us.
          </li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Using the service properly">
        <p>Please don’t:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>try to get into accounts or data that are not yours;</li>
          <li>try to break, overload or get around the service’s security;</li>
          <li>
            type other people’s personal details into exam names or questions to
            the AI tutor;
          </li>
          <li>copy the lessons and questions to publish or sell elsewhere.</li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Lessons and questions">
        <p>
          We check lessons and questions before we approve them. Any that have
          not been checked yet are labelled “Draft: not reviewed yet”. Mistakes
          can still happen in either. The service supports your child’s school
          learning; it does not replace their teachers or school. If you find a
          mistake, please tell us.
        </p>
      </NoticeSection>

      <NoticeSection title="The AI tutor">
        <p>
          The AI tutor is optional and off until you turn it on. AI can be
          wrong: the answer and explanation shown with each question are what
          count. Your child can use it a limited number of times a day.
        </p>
      </NoticeSection>

      <NoticeSection title="Cost and changes to the service">
        <p>
          The service is free and has no adverts. We may change it to improve
          it, fix problems, keep it safe, follow the law, or because a company
          we rely on changes its own service.
        </p>
        <p>
          If we plan to stop the service, or take away an important part of it,
          we will email you at least 30 days before, so you can download your
          child’s records first. We may act sooner only when we have to: for
          safety, security or legal reasons, or because of something outside our
          control. We will then tell you why as soon as we can. When the service
          stops, we delete your data.
        </p>
      </NoticeSection>

      <NoticeSection title="Ending your use">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            You can delete your child’s account, or your own account and your
            children’s, at any time.
          </li>
          <li>
            A student account is deleted after 12 months without the student
            signing in, unless you choose to keep it.
          </li>
          <li>
            We may suspend or close an account that seriously or repeatedly
            breaks these terms. We will tell you why and, unless someone’s
            safety or data is at risk, give you a chance to put it right first.
            You can email us to ask us to look again.
          </li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Our responsibility">
        <p>
          We provide the service with reasonable care and skill, but we cannot
          promise it will always be available or free of mistakes. Nothing in
          these terms limits responsibility that the law does not allow us to
          limit, or your legal rights as a consumer.
        </p>
      </NoticeSection>

      <NoticeSection title="Changes to these terms, and the law">
        <p>
          We may change these terms when the service or the law changes. We will
          show a notice on your parent dashboard at least 30 days before an
          important change applies, unless the law or someone’s safety needs it
          sooner. Until then, the terms you agreed to still apply; email us if
          you want a copy. If you don’t agree with a change, you can delete your
          account at any time.
        </p>
        <p>
          These terms are governed by the law of England and Wales. If you live
          in Scotland or Northern Ireland, you keep the consumer rights the law
          there gives you, and you can go to court there.
        </p>
      </NoticeSection>
    </article>
  );
}
