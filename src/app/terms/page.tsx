import type { Metadata } from "next";
import Link from "next/link";

import { privacyContactEmail } from "@/components/privacy/contact";
import { DraftNotice } from "@/components/privacy/draft-notice";
import { NoticeSection } from "@/components/privacy/notice-section";

export const metadata: Metadata = { title: "Terms of use for parents" };

/**
 * Terms of use (Children's code standard 6; PRIVACY_REVIEW section 8
 * item 2). Keep them in step with the privacy notices and the student
 * version.
 */
export default function ParentTermsPage() {
  return (
    <article className="flex max-w-prose flex-col gap-4">
      <h1 className="text-3xl font-bold">Terms of use for parents</h1>
      <DraftNotice />
      <p className="text-lg">
        These terms explain how Year 8 Learning Adventure may be used. By
        creating an account you agree to them. There is also a{" "}
        <Link href="/terms/students" className="underline">
          short version for students
        </Link>
        , and our{" "}
        <Link href="/privacy" className="underline">
          privacy notice
        </Link>{" "}
        explains what we keep and why.
      </p>

      <NoticeSection title="Who runs the service">
        <p>
          Andrej Mlynarcik runs Year 8 Learning Adventure. Contact:{" "}
          <a href={`mailto:${privacyContactEmail}`} className="underline">
            {privacyContactEmail}
          </a>
          .
        </p>
      </NoticeSection>

      <NoticeSection title="Who can use it">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            Parent accounts are for adults with parental responsibility for the
            child, and only by invitation.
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
          Every lesson and question is checked before it is published, but
          mistakes can still happen. The service supports your child’s school
          learning; it does not replace their teachers or school. If you find a
          mistake, please tell us.
        </p>
      </NoticeSection>

      <NoticeSection title="The AI tutor">
        <p>
          The AI tutor is optional and off until you turn it on. AI can be
          wrong: the checked answer and explanation shown with each question are
          what count. Your child can use it a limited number of times a day.
        </p>
      </NoticeSection>

      <NoticeSection title="Cost and changes to the service">
        <p>
          The service is free and has no adverts. We may change, pause or stop
          it, or parts of it. If we stop it, we will tell you first where we can
          and delete your data as our privacy notice describes.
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
            We may suspend or close an account that breaks these terms, and will
            tell you why.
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
          If we change these terms, we will show the new version here and tell
          you about important changes in the app. These terms are governed by
          the law of England and Wales.
        </p>
      </NoticeSection>
    </article>
  );
}
