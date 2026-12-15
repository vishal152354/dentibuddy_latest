import { addDays } from './time.js';

export const HABIT_IDS = ['brush', 'paste', 'floss', 'water', 'snack', 'night'];
export const STREAK_MIN_HABITS = 4; // a day counts towards the streak when at least this many habits were done

export interface StreakSummaryBase {
  current: number;
  longest: number;
  total_days: number;
  perfect_days: number;
}

export const BADGES: { id: string; title: string; detail: string; earned: (s: StreakSummaryBase) => boolean }[] = [
  { id: 'first', title: 'First check-in', detail: 'Logged habits for the first time', earned: (s) => s.total_days >= 1 },
  { id: 'streak3', title: '3-day streak', detail: 'Three good days in a row', earned: (s) => s.longest >= 3 },
  { id: 'streak7', title: 'One week', detail: 'Seven good days in a row', earned: (s) => s.longest >= 7 },
  { id: 'perfect5', title: 'Five perfect days', detail: 'All six habits on five days', earned: (s) => s.perfect_days >= 5 },
  { id: 'streak14', title: 'Two weeks', detail: 'Fourteen good days in a row', earned: (s) => s.longest >= 14 },
  { id: 'streak30', title: 'Habit hero', detail: 'Thirty good days in a row', earned: (s) => s.longest >= 30 },
];

/** Current/longest streak + badges from a child's habit logs, as of `today` (a "YYYY-MM-DD" in APP_TIMEZONE). */
export function streakSummary(logs: { date: string; habits: string[] }[], today: string) {
  const qualifies = new Map(logs.map((l) => [l.date, l.habits.length >= STREAK_MIN_HABITS]));

  // Current streak: an un-logged today doesn't break it yet, so start from yesterday in that case
  let current = 0;
  let day = qualifies.has(today) ? today : addDays(today, -1);
  while (qualifies.get(day)) { current++; day = addDays(day, -1); }

  let longest = 0, run = 0, prev: string | null = null;
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    const ok = l.habits.length >= STREAK_MIN_HABITS;
    run = ok ? (prev && addDays(prev, 1) === l.date ? run + 1 : 1) : 0;
    prev = ok ? l.date : null;
    longest = Math.max(longest, run);
  }

  const summary: StreakSummaryBase = {
    current, longest,
    total_days: logs.length,
    perfect_days: logs.filter((l) => l.habits.length === HABIT_IDS.length).length,
  };
  return { ...summary, badges: BADGES.map((b) => ({ id: b.id, title: b.title, detail: b.detail, earned: b.earned(summary) })) };
}
