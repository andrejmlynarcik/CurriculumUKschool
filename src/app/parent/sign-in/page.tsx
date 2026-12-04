import type { Metadata } from "next";

import { ParentSignInForm } from "@/components/auth/parent-sign-in-form";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

export const metadata: Metadata = { title: "Parent sign-in" };

export default function ParentSignInPage() {
  const config = getPublicFirebaseConfig();

  return (
    <>
      <h1 className="text-3xl font-bold">Parent sign-in</h1>
      <p className="max-w-prose text-lg">
        Parents set up and look after their child&apos;s account. Students sign
        in separately with their username and PIN.
      </p>
      {config ? (
        <ParentSignInForm config={config} />
      ) : (
        <p role="status" className="max-w-prose">
          Sign-in isn&apos;t available in this environment yet.
        </p>
      )}
    </>
  );
}
