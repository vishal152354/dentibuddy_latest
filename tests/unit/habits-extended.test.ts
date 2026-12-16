import { describe, it, expect } from "vitest";
import { streakSummary, HABIT_IDS, STREAK_MIN_HABITS, BADGES } from "../../server/lib/habits.js";
import { addDays } from "../../server/lib/time.js";

const TODAY = "2026-06-15";
const qualifying = HABIT_IDS.slice(0, STREAK_MIN_HABITS);
const weak = HABIT_IDS.slice(0, STREAK_MIN_HABITS - 1);

/** n consecutive logged days ending on `end`, each with `habits`. */
function run(end: string, n: number, habits: string[] = qualifying) {
  return Array.from({ length: n }, (_, i) => ({ date: addDays(end, -i), habits }));
}
const badge = (logs: { date: string; habits: string[] }[], id: string, today = TODAY) =>
  streakSummary(logs, today).badges.find((b) => b.id === id)!.earned;

describe("streakSummary - habit count on a single day", () => {
  // [habits done, counts toward streak?, is a perfect day?]
  const cases: [number, boolean, boolean][] = [
    [0, false, false], [1, false, false], [2, false, false], [3, false, false],
    [4, true, false], [5, true, false], [6, true, true],
  ];
  for (const [n, qualifies, perfect] of cases) {
    it(`${n} of 6 habits: streak ${qualifies ? "1" : "0"}, perfect ${perfect}`, () => {
      const s = streakSummary([{ date: TODAY, habits: HABIT_IDS.slice(0, n) }], TODAY);
      expect(s.current).toBe(qualifies ? 1 : 0);
      expect(s.perfect_days).toBe(perfect ? 1 : 0);
      expect(s.total_days).toBe(1);
    });
  }
});

describe("streakSummary - streaks ending today", () => {
  for (let n = 1; n <= 10; n++) {
    it(`${n} consecutive qualifying days ending today give current=${n} and longest=${n}`, () => {
      const s = streakSummary(run(TODAY, n), TODAY);
      expect([s.current, s.longest]).toEqual([n, n]);
    });
  }
});

describe("streakSummary - streaks ending yesterday (today not logged yet)", () => {
  for (let n = 1; n <= 5; n++) {
    it(`a ${n}-day run ending yesterday still counts as current=${n}`, () => {
      expect(streakSummary(run(addDays(TODAY, -1), n), TODAY).current).toBe(n);
    });
  }
});

describe("streakSummary - streaks that ended two days ago", () => {
  for (let n = 1; n <= 5; n++) {
    it(`a ${n}-day run ending two days ago is current=0 but longest=${n}`, () => {
      const s = streakSummary(run(addDays(TODAY, -2), n), TODAY);
      expect([s.current, s.longest]).toEqual([0, n]);
    });
  }
});

describe("streakSummary - badge thresholds", () => {
  const streakBadges: [string, number][] = [["streak3", 3], ["streak7", 7], ["streak14", 14], ["streak30", 30]];
  for (const [id, need] of streakBadges) {
    it(`${id} is not earned with a ${need - 1}-day streak`, () => {
      expect(badge(run(TODAY, need - 1), id)).toBe(false);
    });
    it(`${id} is earned with a ${need}-day streak`, () => {
      expect(badge(run(TODAY, need), id)).toBe(true);
    });
  }
  it("perfect5 is not earned with 4 perfect days", () => {
    expect(badge(run(TODAY, 4, HABIT_IDS), "perfect5")).toBe(false);
  });
  it("perfect5 is earned with 5 perfect days", () => {
    expect(badge(run(TODAY, 5, HABIT_IDS), "perfect5")).toBe(true);
  });
  it("first is not earned with no logs", () => {
    expect(badge([], "first")).toBe(false);
  });
  it("first is earned even for a single non-qualifying log", () => {
    expect(badge([{ date: TODAY, habits: weak }], "first")).toBe(true);
  });
  it("a streak badge stays earned after the streak is broken", () => {
    expect(badge(run(addDays(TODAY, -10), 7), "streak7")).toBe(true);
  });
});

describe("streakSummary - calendar boundaries", () => {
  const cases: [string, string, number][] = [
    ["across a month end", "2026-02-02", 4],   // Jan 30 - Feb 2
    ["across a year end", "2027-01-02", 4],    // Dec 30 - Jan 2
    ["across a leap day", "2028-03-01", 4],    // Feb 27, 28, 29, Mar 1
    ["across a non-leap February end", "2026-03-01", 3], // Feb 27, 28, Mar 1
  ];
  for (const [label, end, n] of cases) {
    it(`counts a ${n}-day streak ${label}`, () => {
      const s = streakSummary(run(end, n), end);
      expect([s.current, s.longest]).toEqual([n, n]);
    });
  }
});

describe("streakSummary - ordering and multiple runs", () => {
  it("gives the same result for shuffled logs as for sorted ones", () => {
    const logs = run(TODAY, 5);
    const shuffled = [logs[2], logs[4], logs[0], logs[3], logs[1]];
    const a = streakSummary(logs, TODAY);
    const b = streakSummary(shuffled, TODAY);
    expect([b.current, b.longest]).toEqual([a.current, a.longest]);
  });
  it("picks the longest of runs 2, 5, 3", () => {
    const logs = [...run("2026-05-02", 2), ...run("2026-05-10", 5), ...run("2026-05-20", 3)];
    expect(streakSummary(logs, TODAY).longest).toBe(5);
  });
  it("picks a long early run over a shorter current one", () => {
    const logs = [...run("2026-05-10", 6), ...run(TODAY, 2)];
    const s = streakSummary(logs, TODAY);
    expect([s.current, s.longest]).toEqual([2, 6]);
  });
  it("a single weak day in the middle splits one run into two", () => {
    const logs = [...run(TODAY, 3), { date: addDays(TODAY, -3), habits: weak }, ...run(addDays(TODAY, -4), 3)];
    const s = streakSummary(logs, TODAY);
    expect([s.current, s.longest]).toEqual([3, 3]);
  });
  it("logging today below the minimum resets the current streak even if yesterday qualified", () => {
    const logs = [{ date: TODAY, habits: weak }, ...run(addDays(TODAY, -1), 4)];
    expect(streakSummary(logs, TODAY).current).toBe(0);
  });
  it("a future-dated log does not extend the current streak", () => {
    const logs = [{ date: addDays(TODAY, 1), habits: qualifying }];
    expect(streakSummary(logs, TODAY).current).toBe(0);
  });
});

describe("streakSummary - perfect day counting and badge list", () => {
  const cases: [number, number][] = [[0, 0], [3, 3], [6, 6]];
  for (const [perfect, expected] of cases) {
    it(`counts ${expected} perfect days out of 6 logs when ${perfect} are perfect`, () => {
      const logs = Array.from({ length: 6 }, (_, i) => ({
        date: addDays(TODAY, -i * 2), // non-consecutive on purpose
        habits: i < perfect ? HABIT_IDS : qualifying,
      }));
      expect(streakSummary(logs, TODAY).perfect_days).toBe(expected);
    });
  }
  it("always returns all six badges in the documented order", () => {
    expect(streakSummary([], TODAY).badges.map((b) => b.id)).toEqual(BADGES.map((b) => b.id));
    expect(BADGES.map((b) => b.id)).toEqual(["first", "streak3", "streak7", "perfect5", "streak14", "streak30"]);
  });
});
