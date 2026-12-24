export const mainContentId = "main-content";

/** First focusable element: lets keyboard users jump past the header. */
export function SkipLink() {
  return (
    <a
      href={`#${mainContentId}`}
      className="sr-only rounded-2xl bg-amber-300 px-4 py-3 font-semibold text-black focus:not-sr-only focus:absolute focus:px-4 focus:py-3 focus:top-2 focus:left-2 focus:z-50"
    >
      Skip to main content
    </a>
  );
}
