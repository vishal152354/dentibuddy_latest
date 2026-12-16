import { describe, it, expect } from "vitest";
import { zonedParts, zonedToUtcMs, zonedDate, formatTime12, addDays } from "../../server/lib/time.js";

// Expected values below are hand-computed from the calendar / IANA offsets, not derived
// from the implementation.

describe("formatTime12 - every remaining whole hour", () => {
  const cases: [string, string][] = [
    ["02:00", "2:00 AM"], ["03:00", "3:00 AM"], ["04:00", "4:00 AM"], ["05:00", "5:00 AM"],
    ["06:00", "6:00 AM"], ["07:00", "7:00 AM"], ["08:00", "8:00 AM"], ["09:00", "9:00 AM"],
    ["10:00", "10:00 AM"], ["11:00", "11:00 AM"], ["14:00", "2:00 PM"], ["15:00", "3:00 PM"],
    ["16:00", "4:00 PM"], ["17:00", "5:00 PM"], ["18:00", "6:00 PM"], ["19:00", "7:00 PM"],
    ["20:00", "8:00 PM"], ["21:00", "9:00 PM"], ["22:00", "10:00 PM"],
  ];
  for (const [input, expected] of cases) {
    it(`formats whole hour ${input} as ${expected}`, () => {
      expect(formatTime12(input)).toBe(expected);
    });
  }
});

describe("formatTime12 - quarter-to slots across the day", () => {
  const cases: [string, string][] = [
    ["00:45", "12:45 AM"], ["01:45", "1:45 AM"], ["02:45", "2:45 AM"], ["03:45", "3:45 AM"],
    ["04:45", "4:45 AM"], ["05:45", "5:45 AM"], ["06:45", "6:45 AM"], ["07:45", "7:45 AM"],
    ["08:45", "8:45 AM"], ["09:45", "9:45 AM"], ["10:45", "10:45 AM"], ["11:45", "11:45 AM"],
    ["12:45", "12:45 PM"], ["13:45", "1:45 PM"], ["14:45", "2:45 PM"], ["16:45", "4:45 PM"],
    ["17:45", "5:45 PM"], ["18:45", "6:45 PM"], ["19:45", "7:45 PM"], ["20:45", "8:45 PM"],
    ["21:45", "9:45 PM"], ["22:45", "10:45 PM"], ["23:45", "11:45 PM"],
  ];
  for (const [input, expected] of cases) {
    it(`formats quarter-to slot ${input} as ${expected}`, () => {
      expect(formatTime12(input)).toBe(expected);
    });
  }
});

describe("formatTime12 - minute padding and loose input", () => {
  const cases: [string, string][] = [
    ["07:05", "7:05 AM"],
    ["18:09", "6:09 PM"],
    ["12:01", "12:01 PM"],
    ["00:59", "12:59 AM"],
    ["7:05", "7:05 AM"],   // no leading zero on the hour
    ["9:5", "9:05 AM"],    // single-digit minute gets padded
  ];
  for (const [input, expected] of cases) {
    it(`pads/normalises ${JSON.stringify(input)} to ${expected}`, () => {
      expect(formatTime12(input)).toBe(expected);
    });
  }
});

describe("addDays - calendar table", () => {
  const cases: [string, number, string][] = [
    ["2026-01-31", 1, "2026-02-01"],
    ["2026-02-28", 1, "2026-03-01"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2028-02-29", 1, "2028-03-01"],
    ["2024-02-29", 365, "2025-02-28"],
    ["2024-02-29", 366, "2025-03-01"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2028-03-01", -1, "2028-02-29"],
    ["2000-02-28", 1, "2000-02-29"],   // divisible by 400: leap
    ["1900-02-28", 1, "1900-03-01"],   // divisible by 100 only: not leap
    ["2100-02-28", 1, "2100-03-01"],   // divisible by 100 only: not leap
    ["2026-04-30", 1, "2026-05-01"],
    ["2026-06-30", 1, "2026-07-01"],
    ["2026-09-30", 1, "2026-10-01"],
    ["2026-11-30", 1, "2026-12-01"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2027-01-01", -1, "2026-12-31"],
    ["2026-01-01", 365, "2027-01-01"],
    ["2028-01-01", 366, "2029-01-01"],
    ["2028-01-01", 365, "2028-12-31"],
    ["2026-06-15", 30, "2026-07-15"],
    ["2026-06-15", -30, "2026-05-16"],
    ["2026-01-15", 100, "2026-04-25"],
    ["2026-10-09", 7, "2026-10-16"],
    ["2026-10-09", -7, "2026-10-02"],
    ["2026-03-29", 1, "2026-03-30"],   // a DST change day elsewhere; plain dates are unaffected
    ["2026-07-31", 31, "2026-08-31"],
    ["2026-08-31", 1, "2026-09-01"],
    ["2026-05-31", -31, "2026-04-30"],
    ["2026-12-25", 7, "2027-01-01"],
    ["2026-06-15", 1000, "2029-03-11"],
    ["2026-03-01", -60, "2025-12-31"],
  ];
  for (const [date, n, expected] of cases) {
    it(`addDays(${date}, ${n}) = ${expected}`, () => {
      expect(addDays(date, n)).toBe(expected);
    });
  }
});

describe("addDays - inverse property", () => {
  const cases: [string, number][] = [
    ["2026-01-31", 29], ["2028-02-29", 1], ["2028-02-29", -365], ["2026-12-31", 400],
    ["2026-06-15", -1000], ["2025-03-01", 59], ["2026-10-09", 0], ["2030-07-04", 3650],
    ["2026-02-01", -32], ["1999-12-31", 1],
  ];
  for (const [date, n] of cases) {
    it(`addDays(addDays(${date}, ${n}), ${-n}) returns ${date}`, () => {
      expect(addDays(addDays(date, n), -n)).toBe(date);
    });
  }
});

describe("zonedDate - local calendar date at each side of midnight", () => {
  const U = Date.UTC;
  const cases: [string, number, string, string][] = [
    ["Asia/Kolkata", U(2026, 5, 15, 18, 29), "2026-06-15", "23:59 IST"],
    ["Asia/Kolkata", U(2026, 5, 15, 18, 30), "2026-06-16", "00:00 IST"],
    ["Asia/Tokyo", U(2026, 5, 15, 14, 59), "2026-06-15", "23:59 JST"],
    ["Asia/Tokyo", U(2026, 5, 15, 15, 0), "2026-06-16", "00:00 JST"],
    ["America/New_York", U(2026, 5, 16, 3, 59), "2026-06-15", "23:59 EDT"],
    ["America/New_York", U(2026, 5, 16, 4, 0), "2026-06-16", "00:00 EDT"],
    ["America/New_York", U(2026, 0, 16, 4, 59), "2026-01-15", "23:59 EST"],
    ["America/New_York", U(2026, 0, 16, 5, 0), "2026-01-16", "00:00 EST"],
    ["America/Los_Angeles", U(2026, 5, 16, 6, 59), "2026-06-15", "23:59 PDT"],
    ["America/Los_Angeles", U(2026, 5, 16, 7, 0), "2026-06-16", "00:00 PDT"],
    ["Europe/London", U(2026, 5, 15, 22, 59), "2026-06-15", "23:59 BST"],
    ["Europe/London", U(2026, 5, 15, 23, 0), "2026-06-16", "00:00 BST"],
    ["Europe/London", U(2026, 0, 15, 23, 59), "2026-01-15", "23:59 GMT"],
    ["Australia/Sydney", U(2026, 5, 15, 13, 59), "2026-06-15", "23:59 AEST"],
    ["Australia/Sydney", U(2026, 5, 15, 14, 0), "2026-06-16", "00:00 AEST"],
    ["Australia/Sydney", U(2026, 0, 15, 12, 59), "2026-01-15", "23:59 AEDT"],
    ["Australia/Sydney", U(2026, 0, 15, 13, 0), "2026-01-16", "00:00 AEDT"],
    ["Asia/Kathmandu", U(2026, 5, 15, 18, 14), "2026-06-15", "23:59 NPT (+5:45)"],
    ["Asia/Kathmandu", U(2026, 5, 15, 18, 15), "2026-06-16", "00:00 NPT (+5:45)"],
    ["Pacific/Auckland", U(2026, 5, 15, 11, 59), "2026-06-15", "23:59 NZST"],
    ["Pacific/Auckland", U(2026, 5, 15, 12, 0), "2026-06-16", "00:00 NZST"],
    ["Pacific/Honolulu", U(2026, 5, 16, 9, 59), "2026-06-15", "23:59 HST"],
    ["Pacific/Honolulu", U(2026, 5, 16, 10, 0), "2026-06-16", "00:00 HST"],
    ["Asia/Dubai", U(2026, 5, 15, 19, 59), "2026-06-15", "23:59 GST"],
    ["Asia/Dubai", U(2026, 5, 15, 20, 0), "2026-06-16", "00:00 GST"],
    ["America/Sao_Paulo", U(2026, 5, 16, 2, 59), "2026-06-15", "23:59 BRT"],
    ["America/Sao_Paulo", U(2026, 5, 16, 3, 0), "2026-06-16", "00:00 BRT"],
    ["Asia/Kolkata", U(2026, 11, 31, 18, 30), "2027-01-01", "new year 00:00 IST"],
    ["America/New_York", U(2027, 0, 1, 4, 59), "2026-12-31", "new year's eve 23:59 EST"],
  ];
  for (const [tz, ms, expected, label] of cases) {
    it(`${tz} at ${label} is ${expected}`, () => {
      expect(zonedDate(ms, tz)).toBe(expected);
    });
  }
});

describe("zonedToUtcMs - known offsets", () => {
  const U = Date.UTC;
  const cases: [string, string, string, number][] = [
    ["2026-06-15", "10:00", "Asia/Kolkata", U(2026, 5, 15, 4, 30)],
    ["2026-06-15", "00:00", "Asia/Kolkata", U(2026, 5, 14, 18, 30)],
    ["2026-06-15", "23:30", "Asia/Kolkata", U(2026, 5, 15, 18, 0)],
    ["2026-01-01", "00:00", "Asia/Kolkata", U(2025, 11, 31, 18, 30)],
    ["2026-06-15", "10:00", "America/New_York", U(2026, 5, 15, 14, 0)],
    ["2026-01-15", "10:00", "America/New_York", U(2026, 0, 15, 15, 0)],
    ["2026-06-15", "10:00", "Europe/London", U(2026, 5, 15, 9, 0)],
    ["2026-01-15", "10:00", "Europe/London", U(2026, 0, 15, 10, 0)],
    ["2026-06-15", "10:00", "Asia/Tokyo", U(2026, 5, 15, 1, 0)],
    ["2026-06-15", "10:00", "Australia/Sydney", U(2026, 5, 15, 0, 0)],
    ["2026-01-15", "10:00", "Australia/Sydney", U(2026, 0, 14, 23, 0)],
    ["2026-06-15", "10:00", "Asia/Kathmandu", U(2026, 5, 15, 4, 15)],
    ["2026-06-15", "10:00", "America/Los_Angeles", U(2026, 5, 15, 17, 0)],
    ["2026-06-15", "10:00", "Pacific/Honolulu", U(2026, 5, 15, 20, 0)],
    ["2026-06-15", "10:00", "UTC", U(2026, 5, 15, 10, 0)],
    ["2026-06-15", "10:00", "Pacific/Auckland", U(2026, 5, 14, 22, 0)],
    ["2026-06-15", "10:00", "Asia/Dubai", U(2026, 5, 15, 6, 0)],
    ["2026-06-15", "10:00", "America/Sao_Paulo", U(2026, 5, 15, 13, 0)],
  ];
  for (const [date, time, tz, expected] of cases) {
    it(`${date} ${time} in ${tz} is ${new Date(expected).toISOString()}`, () => {
      expect(zonedToUtcMs(date, time, tz)).toBe(expected);
    });
  }
});

describe("zonedToUtcMs - either side of a DST change", () => {
  const U = Date.UTC;
  const cases: [string, string, string, number, string][] = [
    ["2026-03-07", "12:00", "America/New_York", U(2026, 2, 7, 17, 0), "day before spring-forward (EST)"],
    ["2026-03-08", "12:00", "America/New_York", U(2026, 2, 8, 16, 0), "spring-forward day (EDT)"],
    ["2026-10-31", "12:00", "America/New_York", U(2026, 9, 31, 16, 0), "day before fall-back (EDT)"],
    ["2026-11-01", "12:00", "America/New_York", U(2026, 10, 1, 17, 0), "fall-back day (EST)"],
    ["2026-03-28", "12:00", "Europe/London", U(2026, 2, 28, 12, 0), "day before BST starts"],
    ["2026-03-29", "12:00", "Europe/London", U(2026, 2, 29, 11, 0), "BST start day"],
    ["2026-04-04", "12:00", "Australia/Sydney", U(2026, 3, 4, 1, 0), "day before AEDT ends"],
    ["2026-04-05", "12:00", "Australia/Sydney", U(2026, 3, 5, 2, 0), "AEDT end day"],
  ];
  for (const [date, time, tz, expected, label] of cases) {
    it(`${tz} ${date} ${time} (${label}) is ${new Date(expected).toISOString()}`, () => {
      expect(zonedToUtcMs(date, time, tz)).toBe(expected);
    });
  }
});

describe("zonedToUtcMs / zonedDate - year-boundary round trip", () => {
  const zones = [
    "UTC", "Asia/Kolkata", "America/New_York", "Europe/London", "Australia/Sydney",
    "Asia/Kathmandu", "Pacific/Auckland", "Pacific/Honolulu", "America/Sao_Paulo", "Asia/Tokyo",
  ];
  const moments: [string, string][] = [["2026-12-31", "23:59"], ["2027-01-01", "00:00"]];
  for (const tz of zones) {
    for (const [date, time] of moments) {
      it(`year-boundary ${date} ${time} survives a round trip through ${tz}`, () => {
        expect(zonedDate(zonedToUtcMs(date, time, tz), tz)).toBe(date);
      });
    }
  }
});

describe("zonedParts - field formatting", () => {
  it("uses hour '00' (not '24') at midnight thanks to the h23 hour cycle", () => {
    expect(zonedParts(Date.UTC(2026, 5, 15, 0, 0), "UTC").hour).toBe("00");
  });
  it("passes seconds through", () => {
    expect(zonedParts(Date.UTC(2026, 5, 15, 8, 30, 45), "UTC").second).toBe("45");
  });
  it("zero-pads a single-digit month", () => {
    expect(zonedParts(Date.UTC(2026, 0, 15, 8, 0), "UTC").month).toBe("01");
  });
  it("zero-pads a single-digit day", () => {
    expect(zonedParts(Date.UTC(2026, 5, 3, 8, 0), "UTC").day).toBe("03");
  });
  it("zero-pads a single-digit minute", () => {
    expect(zonedParts(Date.UTC(2026, 5, 15, 8, 7), "UTC").minute).toBe("07");
  });
  it("returns a four-digit year", () => {
    expect(zonedParts(Date.UTC(2026, 5, 15), "UTC").year).toBe("2026");
  });
  it("shows the 45-minute offset of Asia/Kathmandu in the minute field", () => {
    const p = zonedParts(Date.UTC(2026, 5, 15, 0, 0), "Asia/Kathmandu");
    expect([p.hour, p.minute]).toEqual(["05", "45"]);
  });
  it("rolls the year back for a zone behind UTC on new year's morning", () => {
    const p = zonedParts(Date.UTC(2027, 0, 1, 2, 0), "America/Los_Angeles");
    expect([p.year, p.month, p.day, p.hour]).toEqual(["2026", "12", "31", "18"]);
  });
});
