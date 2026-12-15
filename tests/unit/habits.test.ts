import { describe, it, expect } from "vitest";
import { streakSummary, HABIT_IDS, STREAK_MIN_HABITS, BADGES } from "../../server/lib/habits.js";

const full = HABIT_IDS; // all 6 habits = a "perfect" day
const qualifying = HABIT_IDS.slice(0, STREAK_MIN_HABITS); // exactly the minimum to count
const notQualifying = HABIT_IDS.slice(0, STREAK_MIN_HABITS - 1); // one short of the minimum

describe("streakSummary - empty/trivial cases", () => {
  it("returns all zeros for no logs at all", () => {
    const s = streakSummary([], "2026-06-15");
    expect(s.current).toBe(0);
    expect(s.longest).toBe(0);
    expect(s.total_days).toBe(0);
    expect(s.perfect_days).toBe(0);
  });

  it("counts a single qualifying day as a streak of 1", () => {
    const s = streakSummary([{ date: "2026-06-15", habits: qualifying }], "2026-06-15");
    expect(s.current).toBe(1);
    expect(s.longest).toBe(1);
  });

  it("does not count a day below the minimum habit threshold", () => {
    const s = streakSummary([{ date: "2026-06-15", habits: notQualifying }], "2026-06-15");
    expect(s.current).toBe(0);
    expect(s.longest).toBe(0);
    expect(s.total_days).toBe(1); // still logged, just doesn't qualify for the streak
  });
});

describe("streakSummary - consecutive streak building", () => {
  it("builds a 3-day current streak from consecutive qualifying days", () => {
    const logs = [
      { date: "2026-06-13", habits: qualifying },
      { date: "2026-06-14", habits: qualifying },
      { date: "2026-06-15", habits: qualifying },
    ];
    const s = streakSummary(logs, "2026-06-15");
    expect(s.current).toBe(3);
    expect(s.longest).toBe(3);
  });

  it("breaks the current streak on a gap day", () => {
    const logs = [
      { date: "2026-06-12", habits: qualifying },
      { date: "2026-06-13", habits: qualifying },
      // 06-14 missing entirely
      { date: "2026-06-15", habits: qualifying },
    ];
    const s = streakSummary(logs, "2026-06-15");
    expect(s.current).toBe(1); // only today counts, since yesterday is missing
    expect(s.longest).toBe(2); // the earlier 2-day run is still the longest
  });

  it("breaks the streak on a non-qualifying day (logged but below threshold)", () => {
    const logs = [
      { date: "2026-06-13", habits: qualifying },
      { date: "2026-06-14", habits: notQualifying },
      { date: "2026-06-15", habits: qualifying },
    ];
    const s = streakSummary(logs, "2026-06-15");
    expect(s.current).toBe(1);
    expect(s.longest).toBe(1);
  });

  it("doesn't break the current streak just because today hasn't been logged yet", () => {
    const logs = [
      { date: "2026-06-13", habits: qualifying },
      { date: "2026-06-14", habits: qualifying },
      // nothing logged yet for 06-15 ("today")
    ];
    const s = streakSummary(logs, "2026-06-15");
    expect(s.current).toBe(2);
  });

  it("keeps the longest streak even after it's since been broken", () => {
    const logs = [
      { date: "2026-06-01", habits: qualifying },
      { date: "2026-06-02", habits: qualifying },
      { date: "2026-06-03", habits: qualifying },
      { date: "2026-06-04", habits: qualifying },
      { date: "2026-06-05", habits: qualifying }, // 5-day run, then a gap
      { date: "2026-06-10", habits: qualifying }, // isolated day after the gap
    ];
    const s = streakSummary(logs, "2026-06-15");
    expect(s.longest).toBe(5);
    expect(s.current).toBe(0); // most recent logged day (06-10) isn't yesterday/today
  });
});

describe("streakSummary - perfect days + badges", () => {
  it("counts only all-habit days as perfect", () => {
    const logs = [
      { date: "2026-06-13", habits: full },
      { date: "2026-06-14", habits: qualifying }, // qualifies for streak, not perfect
      { date: "2026-06-15", habits: full },
    ];
    const s = streakSummary(logs, "2026-06-15");
    expect(s.perfect_days).toBe(2);
  });

  it("awards the 'first' badge after a single logged day", () => {
    const s = streakSummary([{ date: "2026-06-15", habits: qualifying }], "2026-06-15");
    expect(s.badges.find((b) => b.id === "first")?.earned).toBe(true);
    expect(s.badges.find((b) => b.id === "streak3")?.earned).toBe(false);
  });

  it("awards the 3/7/14/30-day streak badges at their exact thresholds", () => {
    const makeConsecutiveLogs = (n: number, endDate: string) => {
      const logs: { date: string; habits: string[] }[] = [];
      const [y, m, d] = endDate.split("-").map(Number);
      for (let i = 0; i < n; i++) {
        const date = new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10);
        logs.push({ date, habits: qualifying });
      }
      return logs;
    };

    for (const threshold of [3, 7, 14, 30]) {
      const logs = makeConsecutiveLogs(threshold, "2026-06-15");
      const s = streakSummary(logs, "2026-06-15");
      expect(s.longest).toBe(threshold);
      expect(s.badges.find((b) => b.id === `streak${threshold}`)?.earned).toBe(true);
    }
  });

  it("does not award the streak7 badge for a 6-day streak", () => {
    const logs = Array.from({ length: 6 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 5, 15 - i)).toISOString().slice(0, 10),
      habits: qualifying,
    }));
    const s = streakSummary(logs, "2026-06-15");
    expect(s.longest).toBe(6);
    expect(s.badges.find((b) => b.id === "streak7")?.earned).toBe(false);
  });

  it("awards the perfect5 badge after 5 perfect days (need not be consecutive)", () => {
    const logs = Array.from({ length: 5 }, (_, i) => ({ date: `2026-05-0${i + 1}`, habits: full }));
    const s = streakSummary(logs, "2026-06-15");
    expect(s.perfect_days).toBe(5);
    expect(s.badges.find((b) => b.id === "perfect5")?.earned).toBe(true);
  });

  it("every BADGES entry exposes id/title/detail and a working predicate", () => {
    for (const badge of BADGES) {
      expect(typeof badge.id).toBe("string");
      expect(typeof badge.title).toBe("string");
      expect(typeof badge.detail).toBe("string");
      expect(typeof badge.earned({ current: 0, longest: 0, total_days: 0, perfect_days: 0 })).toBe("boolean");
    }
  });
});
