import type { Metadata } from "next";
import Link from "next/link";

import { privacyContactEmail } from "@/components/privacy/contact";
import { DraftNotice } from "@/components/privacy/draft-notice";
import { NoticeSection } from "@/components/privacy/notice-section";

export const metadata: Metadata = { title: "Privacy notice for students" };

/**
 * The student privacy notice, written for 12 and 13 year olds
 * (Children's code standard 4). Keep it in step with the parent notice.
 */
export default function StudentPrivacyPage() {
  return (
    <article className="flex max-w-prose flex-col gap-4">
      <h1 className="text-3xl font-bold">Your privacy</h1>
      <DraftNotice />
      <p className="text-lg">
        Here is what Year 8 Learning Adventure keeps about you, and why.
      </p>
      <NoticeSection title="What we keep">
        <ul className="list-disc space-y-1 pl-6">
          <li>Your username and the name your parent chose for you.</li>
          <li>Your PIN, scrambled so nobody can read it, not even us.</li>
          <li>
            Which questions you got right or wrong, and whether you used a hint.
            We keep the result, not what you typed.
          </li>
          <li>Your exam dates and your scores in checks and mock exams.</li>
          <li>When you last signed in.</li>
        </ul>
        <p>
          We never ask for your surname, birthday, school, email, photo or where
          you are.
        </p>
      </NoticeSection>
      <NoticeSection title="Why">
        <p>
          So the app can show your progress, choose what to practise next and
          plan your revision. It uses fixed rules to do this, and tells you why
          it suggests something.
        </p>
        <p>
          If you don’t want us to use your data like this, you can ask us to
          stop. Tell your parent, or email{" "}
          <a href={`mailto:${privacyContactEmail}`} className="underline">
            {privacyContactEmail}
          </a>
          .
        </p>
      </NoticeSection>
      <NoticeSection title="Who can see it">
        <p>
          You, and your parent. Your parent can see your progress, scores and
          exams. Nobody else can. There are no adverts and we never sell your
          data.
        </p>
      </NoticeSection>
      <NoticeSection title="Things you choose too">
        <p>
          Your parent can turn on an AI tutor or give you extra time in timed
          checks and mock exams. Neither is used until you say yes on your
          dashboard. You can say no, or stop at any time, on the same page.
        </p>
        <p>
          The AI tutor gets the question, the right answer and your answer, but
          never your name or who you are. For extra time, we keep the amount,
          never the reason.
        </p>
      </NoticeSection>
      <NoticeSection title="How long we keep it">
        <p>
          If you don’t sign in for a year, your account and everything in it is
          deleted. Your parent can also delete it at any time.
        </p>
      </NoticeSection>
      <NoticeSection title="Your rights">
        <p>
          It is your data. You can ask to see it, put mistakes right, have it
          deleted, or stop us using it. Your parent can do this for you, or you
          can email us yourself.
        </p>
      </NoticeSection>
      <NoticeSection title="If you are worried or unhappy">
        <p>
          Talk to your parent, or email{" "}
          <a href={`mailto:${privacyContactEmail}`} className="underline">
            {privacyContactEmail}
          </a>
          . We will tell you we got your message within 30 days, look into it
          and tell you what we found. If it is urgent, say so and tell us why.
        </p>
        <p>
          You can also complain to the Information Commissioner’s Office
          (ico.org.uk). It checks that people’s data is looked after properly.
        </p>
        <p>
          You can read the{" "}
          <Link href="/privacy" className="underline">
            longer notice for parents
          </Link>{" "}
          too.
        </p>
      </NoticeSection>
    </article>
  );
}
