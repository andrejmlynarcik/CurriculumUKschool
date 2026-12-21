import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ParentSignInForm } from "@/components/auth/parent-sign-in-form";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

export const metadata: Metadata = { title: "Parent sign-in" };

export default function ParentSignInPage({
  searchParams,
}: PageProps<"/parent/sign-in">) {
  const config = getPublicFirebaseConfig();

  return (
    <>
      <h1 className="text-3xl font-bold">Parent sign-in</h1>
      <Suspense fallback={null}>
        <DeletedNotice searchParams={searchParams} />
      </Suspense>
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
      <p className="max-w-prose">
        Read how we look after your and your child&apos;s data in the{" "}
        <Link href="/privacy" className="underline">
          privacy notice for parents
        </Link>
        , and the{" "}
        <Link href="/terms" className="underline">
          terms of use
        </Link>
        .
      </p>
    </>
  );
}

/** Shown after a parent deletes their account (?deleted=1). */
async function DeletedNotice({
  searchParams,
}: Pick<PageProps<"/parent/sign-in">, "searchParams">) {
  const { deleted } = await searchParams;
  if (deleted !== "1") return null;
  return (
    <p role="status" className="max-w-prose font-medium text-green-800">
      Your account and your students&apos; accounts have been deleted.
    </p>
  );
}
