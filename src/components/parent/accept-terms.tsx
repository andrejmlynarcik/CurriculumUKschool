"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { sendJson } from "@/components/auth/server-session";

/**
 * Asks a parent to agree to the terms of use: when they changed, or when
 * no agreement was recorded (accounts made before it was).
 */
export function AcceptTerms({
  version,
  changedFrom,
}: {
  version: string;
  /** When changed terms apply from, already formatted; null if new. */
  changedFrom: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function accept() {
    setBusy(true);
    setFailed(false);
    try {
      await sendJson("/api/v1/parent/terms", { termsVersion: version });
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
        {changedFrom ? "Our terms of use are changing" : "Terms of use"}
      </h2>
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
        . If you don&apos;t agree, you can delete your account at the bottom of
        this page.
      </p>
      <button
        type="button"
        onClick={accept}
        disabled={busy}
        className="min-h-11 self-start rounded-md bg-indigo-700 px-4 font-semibold text-white disabled:opacity-60"
      >
        I agree to the terms of use
      </button>
      {failed ? (
        <p role="alert" className="text-red-700">
          Something went wrong. Please reload the page and try again.
        </p>
      ) : null}
    </section>
  );
}
