import type { Metadata } from "next";
import Link from "next/link";

import { DraftNotice } from "@/components/privacy/draft-notice";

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

      <h2 className="text-2xl font-semibold">What we keep</h2>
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

      <h2 className="text-2xl font-semibold">Why</h2>
      <p>
        So the app can show your progress, choose what to practise next and plan
        your revision. It uses fixed rules to do this, and tells you why it
        suggests something.
      </p>

      <h2 className="text-2xl font-semibold">Who can see it</h2>
      <p>
        You, and your parent. Your parent can see your progress, scores and
        exams. Nobody else can. There are no adverts and we never sell your
        data.
      </p>

      <h2 className="text-2xl font-semibold">The AI tutor</h2>
      <p>
        If your parent turns it on, the AI tutor gets the question, the right
        answer and your answer, but never your name or who you are.
      </p>

      <h2 className="text-2xl font-semibold">How long we keep it</h2>
      <p>
        If you don’t sign in for a year, your account and everything in it is
        deleted. Your parent can also delete it at any time.
      </p>

      <h2 className="text-2xl font-semibold">If you are worried</h2>
      <p>
        Talk to your parent. They can see, download or delete your data, and can
        ask us questions. You can read the{" "}
        <Link href="/privacy" className="underline">
          longer notice for parents
        </Link>{" "}
        too.
      </p>
    </article>
  );
}
