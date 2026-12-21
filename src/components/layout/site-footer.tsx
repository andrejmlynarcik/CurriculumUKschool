import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-6 gap-y-2 px-4 py-4 text-sm text-slate-600">
        <p>Year 8 Learning Adventure — learning comes first.</p>
        <nav
          aria-label="Privacy and terms"
          className="flex flex-wrap gap-x-4 gap-y-1"
        >
          <Link href="/privacy" className="underline">
            Privacy for parents
          </Link>
          <Link href="/privacy/students" className="underline">
            Privacy for students
          </Link>
          <Link href="/terms" className="underline">
            Terms for parents
          </Link>
          <Link href="/terms/students" className="underline">
            Rules for students
          </Link>
        </nav>
      </div>
    </footer>
  );
}
