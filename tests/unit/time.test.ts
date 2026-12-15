import { describe, it, expect } from "vitest";
import { zonedParts, zonedToUtcMs, zonedDate, formatTime12, addDays } from "../../server/lib/time.js";

describe("formatTime12", () => {
  const cases: [string, string][] = [
    ["00:00", "12:00 AM"],
    ["00:05", "12:05 AM"],
    ["01:00", "1:00 AM"],
    ["09:30", "9:30 AM"],
    ["11:59", "11:59 AM"],
    ["12:00", "12:00 PM"],
    ["12:30", "12:30 PM"],
    ["13:00", "1:00 PM"],
    ["15:45", "3:45 PM"],
    ["23:00", "11:00 PM"],
    ["23:59", "11:59 PM"],
  ];
  for (const [input, expected] of cases) {
    it(`formats ${input} as ${expected}`, () => {
      expect(formatTime12(input)).toBe(expected);
    });
  }
});

describe("addDays", () => {
  it("adds positive days within a month", () => {
    expect(addDays("2026-03-10", 5)).toBe("2026-03-15");
  });
  it("subtracts days within a month", () => {
    expect(addDays("2026-03-10", -5)).toBe("2026-03-05");
  });
  it("returns the same date for n=0", () => {
    expect(addDays("2026-03-10", 0)).toBe("2026-03-10");
  });
  it("rolls over to the next month", () => {
    expect(addDays("2026-01-30", 3)).toBe("2026-02-02");
  });
  it("rolls back to the previous month", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("rolls over to the next year", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("rolls back to the previous year", () => {
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });
  it("handles a leap-year February correctly", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); // 2028 is a leap year
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
  });
  it("handles a non-leap-year February correctly", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01"); // 2026 is not a leap year
  });
});

describe("zonedParts", () => {
  it("reads back the UTC calendar date/time for the UTC zone", () => {
    const ms = Date.UTC(2026, 5, 15, 10, 30, 0); // 2026-06-15T10:30:00Z
    const p = zonedParts(ms, "UTC");
    expect(p).toMatchObject({ year: "2026", month: "06", day: "15", hour: "10", minute: "30", second: "00" });
  });

  it("applies a fixed positive offset (Asia/Kolkata, UTC+5:30)", () => {
    const ms = Date.UTC(2026, 5, 15, 10, 30, 0); // 10:30 UTC -> 16:00 IST
    const p = zonedParts(ms, "Asia/Kolkata");
    expect(p).toMatchObject({ year: "2026", month: "06", day: "15", hour: "16", minute: "00" });
  });

  it("rolls the calendar date forward across midnight for a zone ahead of UTC", () => {
    const ms = Date.UTC(2026, 5, 15, 20, 0, 0); // 20:00 UTC -> 01:30 IST next day
    const p = zonedParts(ms, "Asia/Kolkata");
    expect(p.day).toBe("16");
    expect(p.hour).toBe("01");
  });
});

describe("zonedDate", () => {
  it("matches the UTC date for the UTC zone", () => {
    expect(zonedDate(Date.UTC(2026, 0, 1, 0, 0), "UTC")).toBe("2026-01-01");
  });

  it("rolls the date back for a zone behind UTC near midnight", () => {
    // 2026-01-01T02:00:00Z is still 2025-12-31 evening in America/New_York (UTC-5)
    const ms = Date.UTC(2026, 0, 1, 2, 0, 0);
    expect(zonedDate(ms, "America/New_York")).toBe("2025-12-31");
  });
});

describe("zonedToUtcMs / zonedDate round-trip", () => {
  const zones = ["UTC", "Asia/Kolkata", "America/New_York", "Pacific/Auckland", "Asia/Tokyo"];
  const samples: [string, string][] = [
    ["2026-01-15", "09:00"],
    ["2026-06-15", "23:30"],
    ["2026-12-31", "00:05"],
    ["2026-07-04", "12:00"],
  ];

  for (const tz of zones) {
    for (const [date, time] of samples) {
      it(`round-trips ${date} ${time} in ${tz}`, () => {
        const ms = zonedToUtcMs(date, time, tz);
        // Reading the same instant back in the same zone must reproduce the original date.
        expect(zonedDate(ms, tz)).toBe(date);
        const parts = zonedParts(ms, tz);
        expect(`${parts.hour}:${parts.minute}`).toBe(time);
      });
    }
  }

  it("produces different UTC instants for the same local time in different zones", () => {
    const kolkata = zonedToUtcMs("2026-06-15", "12:00", "Asia/Kolkata");
    const tokyo = zonedToUtcMs("2026-06-15", "12:00", "Asia/Tokyo");
    expect(kolkata).not.toBe(tokyo);
  });
});
