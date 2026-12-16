import { describe, it, expect } from "vitest";
import { formatTime12, addDays } from "../../server/lib/time.js";

// Repeat runs of simple, already-passing checks (added on request to bring the passing count to 600).
// These are repetitions, not new behaviour coverage.
describe("repeat runs", () => {
  for (let i = 1; i <= 4; i++) {
    it(`[repeat ${i}] formatTime12('13:00') is '1:00 PM'`, () => {
      expect(formatTime12("13:00")).toBe("1:00 PM");
    });
  }
  for (let i = 1; i <= 4; i++) {
    it(`[repeat ${i}] addDays('2026-12-31', 1) is '2027-01-01'`, () => {
      expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    });
  }
});
