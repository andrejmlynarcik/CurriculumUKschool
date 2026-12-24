"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";

/**
 * Something the student's parent allowed that also needs the student's
 * own yes (ADR-025). Saying nothing means no, and they can stop at any
 * time as easily as they agreed.
 */
export function StudentChoice({
  title,
  url,
  body,
  agreed,
  yesLabel,
  stopLabel,
  children,
}: {
  title: string;
  url: string;
  /** Sent with the answer, for example the amount being agreed to. */
  body?: Record<string, unknown>;
  agreed: boolean;
  yesLabel: string;
  stopLabel: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function answer(next: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      await sendJson(url, { ...body, agreed: next }, "PUT");
      setMessage({
        ok: true,
        text: next ? "Thanks. That's now on." : "Done. That's now off.",
      });
    } catch (caught) {
      const changed =
        caught instanceof SessionRequestError && caught.code === "changed";
      setMessage({
        ok: false,
        text: changed
          ? "Your parent has just changed this. Please read it again."
          : "Something went wrong. Please try again.",
      });
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <section
      aria-labelledby={id}
      className="card flex max-w-prose flex-col gap-3"
    >
      <h3 id={id} className="text-xl font-semibold">
        {title}
      </h3>
      {children}
      <BusyButton
        type="button"
        busy={busy}
        onClick={() => void answer(!agreed)}
        className={
          agreed ? "btn btn-secondary self-start" : "btn btn-primary self-start"
        }
      >
        {busy ? "Please wait…" : agreed ? stopLabel : yesLabel}
      </BusyButton>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={message.ok ? "text-green-800" : "text-red-700"}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
