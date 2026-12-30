import type { WeekDay } from "@/modules/learning-analytics/week";

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "UTC",
  });
  return (date: string) => formatter.format(new Date(`${date}T12:00:00Z`));
};
const shortDay = format({ weekday: "short" });
const longDay = format({ weekday: "long", day: "numeric", month: "long" });

const practisedMark = "size-2 rounded-full";
const testMark = "h-2 w-4 rounded-full";

/** Monday to Sunday: today, days with practice, and days with a test. */
export function WeekStrip({ days }: { days: readonly WeekDay[] }) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {days.map((day) => {
          const notes = [
            day.today ? "today" : null,
            day.practised ? "practised" : null,
            day.test ? "test day" : null,
          ].filter(Boolean);
          const look = day.today
            ? "border-ink bg-ink text-white"
            : day.test
              ? "border-pink-600 bg-pink-100"
              : "border-slate-200 bg-white";
          return (
            <li
              key={day.date}
              className={`flex flex-col items-center gap-1 rounded-[1.25rem] border py-2.5 ${look}`}
            >
              <span className="sr-only">
                {[longDay(day.date), ...notes].join(", ")}
              </span>
              <span aria-hidden="true" className="text-xs">
                {shortDay(day.date)}
              </span>
              <span aria-hidden="true" className="text-lg font-bold">
                {Number(day.date.slice(-2))}
              </span>
              <span
                aria-hidden="true"
                className="flex h-2 items-center justify-center gap-0.5"
              >
                {day.practised ? (
                  <span
                    className={`${practisedMark} ${day.today ? "bg-emerald-400" : "bg-emerald-700"}`}
                  />
                ) : null}
                {day.test ? (
                  <span
                    className={`${testMark} ${day.today ? "bg-pink-300" : "bg-pink-700"}`}
                  />
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      <p aria-hidden="true" className="flex gap-4 text-sm text-slate-700">
        <span className="flex items-center gap-1.5">
          <span className={`${practisedMark} bg-emerald-700`} /> Practised
        </span>
        <span className="flex items-center gap-1.5">
          <span className={`${testMark} bg-pink-700`} /> Test
        </span>
      </p>
    </div>
  );
}
