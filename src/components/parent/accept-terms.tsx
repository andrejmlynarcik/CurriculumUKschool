"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { sendJson } from "@/components/auth/server-session";

/**
 * Asks a parent to agree to the terms of use and confirm parental
 * responsibility: when the terms changed, or when either was never
 * recorded (accounts made before it was).
 */
export function AcceptTerms({
  version,
  changedFrom,
  confirmOnly = false,
}: {
  version: string;
  /** When changed terms apply from, already formatted; null if new. */
  changedFrom: string | null;
  /** They already agreed to these terms; only the confirmation is new. */
  confirmOnly?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function accept() {
    setBusy(true);
    setFailed(false);
    try {
      await sendJson("/api/v1/parent/terms", {
        termsVersion: version,
        parentalResponsibility: true,
      });
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="terms-heading"
      className="flex max-w-prose flex-col gap-2 rounded-md border border-amber-400 bg-amber-50 p-4"
    >
      <h2 id="terms-heading" className="text-xl font-semibold">
        {confirmOnly
          ? "Please confirm you are the parent"
          : changedFrom
            ? "Our terms of use are changing"
            : "Terms of use"}
      </h2>
      {confirmOnly ? null : (
        <p>
          {changedFrom ? (
            <>
              The new terms apply from <strong>{changedFrom}</strong>.{" "}
            </>
          ) : null}
          Please read the{" "}
          <Link href="/terms" className="underline">
            terms of use
          </Link>
          . If you don&apos;t agree, you can delete your account at the bottom
          of this page.
        </p>
      )}
      <p>
        {confirmOnly
          ? "Only an adult with parental responsibility may manage a child’s account. "
          : "Please also confirm that you may manage your child’s account. "}
        Parental responsibility means the legal rights and duties a parent has.
        If you don&apos;t have it for a child you added, please delete that
        student.
      </p>
      <BusyButton
        type="button"
        onClick={accept}
        busy={busy}
        className="min-h-11 self-start rounded-md bg-indigo-700 px-4 py-2 text-left font-semibold text-white aria-disabled:opacity-60"
      >
        {confirmOnly
          ? "I am an adult with parental responsibility for each child I add"
          : "I agree to the terms, and I am an adult with parental responsibility for each child I add"}
      </BusyButton>
      {failed ? (
        <p role="alert" className="text-red-700">
          Something went wrong. Please reload the page and try again.
        </p>
      ) : null}
    </section>
  );
}
