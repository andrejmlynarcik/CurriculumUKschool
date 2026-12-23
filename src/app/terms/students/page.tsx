import type { Metadata } from "next";
import Link from "next/link";

import { DraftNotice } from "@/components/privacy/draft-notice";
import { NoticeSection } from "@/components/privacy/notice-section";

export const metadata: Metadata = { title: "Rules for students" };

/**
 * The terms of use written for 12 and 13 year olds (Children's code
 * standard 6). Keep them in step with the parent terms.
 */
export default function StudentTermsPage() {
  return (
    <article className="flex max-w-prose flex-col gap-4">
      <h1 className="text-3xl font-bold">The rules</h1>
      <DraftNotice />
      <p className="text-lg">
        A few simple rules for using Year 8 Learning Adventure.
      </p>

      <NoticeSection title="Your account">
        <ul className="list-disc space-y-1 pl-6">
          <li>Your parent set up your account. It is only for you.</li>
          <li>Keep your PIN secret, even from friends.</li>
          <li>
            If you think someone knows your PIN, tell your parent so they can
            change it.
          </li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Be fair">
        <ul className="list-disc space-y-1 pl-6">
          <li>Don’t try to get into anyone else’s account.</li>
          <li>Don’t try to break or trick the app.</li>
          <li>
            Don’t type names or personal details into exam names or the AI
            tutor.
          </li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Lessons, answers and the AI tutor">
        <p>
          We check the lessons, and label any we haven’t checked yet as “Draft”.
          If something looks wrong, tell your parent. The AI tutor can make
          mistakes: the answer and explanation shown with the question are the
          ones that count. The app helps you learn; it doesn’t replace your
          teachers.
        </p>
      </NoticeSection>

      <NoticeSection title="If you stop using it">
        <p>
          If you don’t sign in for a year, your account is deleted. Your parent
          can also delete it at any time.
        </p>
      </NoticeSection>

      <NoticeSection title="Questions?">
        <p>
          Ask your parent. They can read the{" "}
          <Link href="/terms" className="underline">
            full terms for parents
          </Link>{" "}
          and{" "}
          <Link href="/privacy/students" className="underline">
            what we keep about you
          </Link>
          .
        </p>
      </NoticeSection>
    </article>
  );
}
