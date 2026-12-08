import { badges, type Achievements } from "@/modules/gamification/achievements";

/**
 * XP, the current streak and badges (ADR-014). Rewards for effort, shown
 * apart from mastery.
 */
export function AchievementsPanel({
  achievements,
}: {
  achievements: Achievements;
}) {
  const { xp, currentStreak, earned } = achievements;
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-4 sm:max-w-md">
        <div className="rounded-lg border border-slate-300 bg-white p-4 text-slate-900">
          <dt className="text-sm text-slate-600">XP</dt>
          <dd className="text-3xl font-bold">{xp}</dd>
        </div>
        <div className="rounded-lg border border-slate-300 bg-white p-4 text-slate-900">
          <dt className="text-sm text-slate-600">Practice streak</dt>
          <dd className="text-3xl font-bold">
            {currentStreak} {currentStreak === 1 ? "day" : "days"}
          </dd>
        </div>
      </dl>
      <ul aria-label="Badges" className="grid gap-3 sm:grid-cols-2">
        {badges.map((badge) => {
          const has = earned.has(badge.id);
          return (
            <li
              key={badge.id}
              className={`flex flex-col gap-1 rounded-lg border p-4 ${
                has
                  ? "border-amber-400 bg-amber-50 text-amber-950"
                  : "border-dashed border-slate-400 bg-white text-slate-700"
              }`}
            >
              <p className="font-semibold">
                {has ? "★ " : ""}
                {badge.name}
                <span className="sr-only">
                  {has ? " (earned)" : " (not earned yet)"}
                </span>
              </p>
              <p className="text-sm">{badge.description}</p>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-slate-600">
        XP is for effort: 10 for each question answered on your own, 5 with
        help, once a day per question. It does not change mastery.
      </p>
    </div>
  );
}
