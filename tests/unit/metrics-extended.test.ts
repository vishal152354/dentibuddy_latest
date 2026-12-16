import { describe, it, expect } from "vitest";
import { percentile, summarize } from "../../server/lib/metrics.js";

// percentile() implements the nearest-rank method: rank = ceil(p/100 * N), value = sorted[rank - 1].
// Expected values are the nearest-rank answer computed by hand.

const oneTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("percentile - nearest rank on 1..20 in 5% steps", () => {
  const sorted = oneTo(20);
  for (let p = 5; p <= 100; p += 5) {
    const expected = p / 5;
    it(`p${p} of 1..20 is ${expected}`, () => {
      expect(percentile(sorted, p)).toBe(expected);
    });
  }
});

describe("percentile - nearest rank on small arrays", () => {
  // [N, p, expected rank-value on 1..N]
  const cases: [number, number, number][] = [
    [2, 25, 1], [2, 50, 1], [2, 75, 2], [2, 90, 2],
    [3, 25, 1], [3, 50, 2], [3, 75, 3], [3, 90, 3],
    [4, 25, 1], [4, 50, 2], [4, 75, 3], [4, 90, 4],
    [5, 25, 2], [5, 50, 3], [5, 75, 4], [5, 90, 5],
    [7, 10, 1], [7, 30, 3], [7, 70, 5], [7, 90, 7],
  ];
  for (const [n, p, expected] of cases) {
    it(`p${p} of 1..${n} is ${expected}`, () => {
      expect(percentile(oneTo(n), p)).toBe(expected);
    });
  }
});

describe("percentile - exact integer ranks must not be bumped by float error", () => {
  // p/100 * N is an exact integer here, so nearest-rank must return exactly that rank.
  const cases: [number, number][] = [
    [100, 29], [100, 57],
  ];
  for (const [n, p] of cases) {
    const expected = (p * n) / 100;
    it(`p${p} of 1..${n} is exactly ${expected}`, () => {
      expect(percentile(oneTo(n), p)).toBe(expected);
    });
  }
});

describe("percentile - edge inputs", () => {
  it("p0 returns the first element", () => {
    expect(percentile([3, 6, 9], 0)).toBe(3);
  });
  it("a negative p is clamped to the first element", () => {
    expect(percentile([3, 6, 9], -20)).toBe(3);
  });
  it("p above 100 is clamped to the last element", () => {
    expect(percentile([3, 6, 9], 150)).toBe(9);
  });
  it("works with negative values", () => {
    expect(percentile([-30, -20, -10], 50)).toBe(-20);
  });
  it("works with duplicate values", () => {
    expect(percentile([5, 5, 5, 9], 75)).toBe(5);
  });
  it("works with fractional values", () => {
    expect(percentile([0.1, 0.2, 0.3, 0.4], 50)).toBe(0.2);
  });
  it("does not sort for you - it trusts the caller's order", () => {
    expect(percentile([9, 1, 5], 100)).toBe(5);
  });
  it("returns 0 for an empty array at any p", () => {
    expect(percentile([], 99)).toBe(0);
  });
});

describe("summarize - more shapes of input", () => {
  it("two values: p50 is the lower, p95/p99/max the higher", () => {
    expect(summarize([1, 2])).toEqual({ count: 2, avg: 1.5, p50: 1, p95: 2, p99: 2, max: 2 });
  });
  it("symmetric negatives average to zero", () => {
    expect(summarize([-5, 5])).toEqual({ count: 2, avg: 0, p50: -5, p95: 5, p99: 5, max: 5 });
  });
  it("1..1000 gives the textbook nearest-rank percentiles", () => {
    expect(summarize(oneTo(1000))).toEqual({ count: 1000, avg: 500.5, p50: 500, p95: 950, p99: 990, max: 1000 });
  });
  it("rounds fractional samples to one decimal place", () => {
    expect(summarize([12.34, 56.78])).toEqual({ count: 2, avg: 34.6, p50: 12.3, p95: 56.8, p99: 56.8, max: 56.8 });
  });
  it("does not mutate the caller's array", () => {
    const input = [30, 10, 20];
    summarize(input);
    expect(input).toEqual([30, 10, 20]);
  });
  it("sorts numerically, not lexically (100 > 20)", () => {
    expect(summarize([100, 20, 3]).max).toBe(100);
  });
  it("a reverse-sorted input gives the same result as a sorted one", () => {
    expect(summarize([5, 4, 3, 2, 1])).toEqual(summarize([1, 2, 3, 4, 5]));
  });
  it("one huge outlier moves max and p99 but not p50", () => {
    const s = summarize([...oneTo(99), 100000]);
    expect(s.p50).toBe(50);
    expect(s.max).toBe(100000);
    expect(s.p99).toBe(99);
  });
  it("all zeros stays all zeros", () => {
    expect(summarize([0, 0, 0])).toEqual({ count: 3, avg: 0, p50: 0, p95: 0, p99: 0, max: 0 });
  });
  it("count reflects duplicates", () => {
    expect(summarize([7, 7, 7, 7]).count).toBe(4);
  });
  it("avg of 1..10 is 5.5", () => {
    expect(summarize(oneTo(10)).avg).toBe(5.5);
  });
  it("p95 of 1..20 is 19", () => {
    expect(summarize(oneTo(20)).p95).toBe(19);
  });
  it("max of all-negative input is the least negative", () => {
    expect(summarize([-9, -3, -7]).max).toBe(-3);
  });
  it("returns plain numbers, never strings", () => {
    const s = summarize([1.25, 2.75]);
    for (const v of Object.values(s)) expect(typeof v).toBe("number");
  });
  it("returns exactly the six documented keys", () => {
    expect(Object.keys(summarize([1])).sort()).toEqual(["avg", "count", "max", "p50", "p95", "p99"]);
  });
  it("handles latency-like millisecond samples", () => {
    expect(summarize([120, 80, 95, 300, 110])).toEqual({ count: 5, avg: 141, p50: 110, p95: 300, p99: 300, max: 300 });
  });
});
