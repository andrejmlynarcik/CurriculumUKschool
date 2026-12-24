import Link from "next/link";

import { WelcomePicture } from "@/components/layout/welcome-picture";

const areas = [
  { href: "/student", label: "I’m a student", look: "bg-ink text-white" },
  { href: "/parent", label: "I’m a parent", look: "bg-zinc-200" },
];

export default function HomePage() {
  return (
    <div className="grid overflow-hidden rounded-[2.25rem] bg-white md:grid-cols-2 md:items-stretch">
      <div className="flex items-end justify-center bg-[#eceef1] pt-4">
        <WelcomePicture />
      </div>
      <div className="flex flex-col items-center justify-center gap-6 px-6 py-8 text-center md:py-16">
        <h1 className="max-w-72 text-4xl leading-tight font-medium tracking-tight">
          Year 8 Learning <strong className="font-bold">Adventure</strong>
        </h1>
        <p className="max-w-80 text-lg text-slate-600">
          Learn, practise and build real understanding, one step at a time.
        </p>
        <ul className="flex w-full max-w-sm flex-col gap-3">
          {areas.map(({ href, label, look }) => (
            <li key={href}>
              <Link
                href={href}
                className={`flex min-h-16 items-center justify-between rounded-full py-2 pr-2 pl-7 text-lg font-semibold ${look}`}
              >
                {label}
                <span
                  aria-hidden="true"
                  className="flex size-12 items-center justify-center rounded-full bg-white text-ink"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
