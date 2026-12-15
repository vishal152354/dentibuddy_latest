import { describe, it, expect } from "vitest";
import { percentile, summarize } from "../../server/lib/metrics.js";

describe("percentile", () => {
  it("returns 0 for an empty array", () => {
    expect(percentile([], 50)).toBe(0);
  });
  it("returns the only value for a single-element array", () => {
    expect(percentile([42], 50)).toBe(42);
    expect(percentile([42], 99)).toBe(42);
  });
  it("computes p50 (median-ish) on a sorted array of 10", () => {
    const sorted = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(percentile(sorted, 50)).toBe(5);
  });
  it("computes p95 on a sorted array of 100", () => {
    const sorted = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(sorted, 95)).toBe(95);
  });
  it("computes p99 on a sorted array of 100", () => {
    const sorted = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(sorted, 99)).toBe(99);
  });
  it("clamps to the last element for p100", () => {
    const sorted = [10, 20, 30];
    expect(percentile(sorted, 100)).toBe(30);
  });
});

describe("summarize", () => {
  it("summarizes an empty list with all zeros", () => {
    const s = summarize([]);
    expect(s).toEqual({ count: 0, avg: 0, p50: 0, p95: 0, p99: 0, max: 0 });
  });

  it("computes count/avg/max for a simple list", () => {
    const s = summarize([10, 20, 30, 40, 50]);
    expect(s.count).toBe(5);
    expect(s.avg).toBe(30);
    expect(s.max).toBe(50);
  });

  it("sorts unsorted input before computing percentiles", () => {
    const s = summarize([50, 10, 30, 20, 40]);
    expect(s.avg).toBe(30);
    expect(s.max).toBe(50);
  });

  it("rounds avg to one decimal place", () => {
    const s = summarize([1, 2, 2]);
    expect(s.avg).toBeCloseTo(1.7, 1);
  });

  it("handles a single sample", () => {
    const s = summarize([123.456]);
    expect(s.count).toBe(1);
    expect(s.avg).toBe(123.5);
    expect(s.max).toBe(123.5);
  });

  it("handles all-identical values", () => {
    const s = summarize([5, 5, 5, 5]);
    expect(s.avg).toBe(5);
    expect(s.p50).toBe(5);
    expect(s.p95).toBe(5);
    expect(s.max).toBe(5);
  });
});
