import type { Metadata } from "next";
import Link from "next/link";

import { StudentSignInForm } from "@/components/auth/student-sign-in-form";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

export const metadata: Metadata = { title: "Student sign-in" };

export default function StudentSignInPage() {
  const config = getPublicFirebaseConfig();

  return (
    <>
      <h1 className="text-3xl font-bold">Student sign-in</h1>
      <p className="max-w-prose text-lg">
        Sign in with the username and PIN your parent set up for you.
      </p>
      {config ? (
        <StudentSignInForm config={config} />
      ) : (
        <p role="status" className="max-w-prose">
          Sign-in isn&apos;t available in this environment yet.
        </p>
      )}
      <p className="max-w-prose">
        <Link href="/privacy/students" className="underline">
          What we keep about you, and why
        </Link>
        {" · "}
        <Link href="/terms/students" className="underline">
          The rules
        </Link>
      </p>
    </>
  );
}
