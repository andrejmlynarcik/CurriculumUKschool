"use client";

/**
 * Shown when a page fails on the server, instead of a loading message
 * that never ends. The reference matches the server log entry.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert" className="flex flex-col items-start gap-3">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="text-lg">
        This page could not load. Please try again in a moment.
      </p>
      {error.digest ? (
        <p className="text-slate-700">
          Reference: <code className="font-mono">{error.digest}</code>
        </p>
      ) : null}
      <button type="button" onClick={reset} className="btn btn-primary">
        Try again
      </button>
    </section>
  );
}
