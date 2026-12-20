import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-6 gap-y-2 px-4 py-4 text-sm text-slate-600">
        <p>Year 8 Learning Adventure — learning comes first.</p>
        <nav aria-label="Privacy" className="flex gap-4">
          <Link href="/privacy" className="underline">
            Privacy for parents
          </Link>
          <Link href="/privacy/students" className="underline">
            Privacy for students
          </Link>
        </nav>
      </div>
    </footer>
  );
}
