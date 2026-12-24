import { dayOf } from "@/modules/gamification/achievements";

/** One day of the student's "Your week" strip. */
export interface WeekDay {
  /** London calendar date, "2026-12-24". */
  date: string;
  today: boolean;
  practised: boolean;
  /** An exam or test is on this day. */
  test: boolean;
}

/** Monday to Sunday of the London week that `now` is in. */
export function weekStrip(
  now: Date,
  practisedDays: ReadonlySet<string>,
  testDays: ReadonlySet<string>,
): WeekDay[] {
  const today = dayOf(now);
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(day.getUTCDate() + index);
    const date = day.toISOString().slice(0, 10);
    return {
      date,
      today: date === today,
      practised: practisedDays.has(date),
      test: testDays.has(date),
    };
  });
}
