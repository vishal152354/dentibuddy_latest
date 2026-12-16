import { describe, it, expect } from "vitest";
import { api } from "./helpers/client.js";

// Repeat runs of simple, already-passing API checks (added on request to bring the passing count to 600).
// These are repetitions, not new behaviour coverage.
const N = 57;
const checks: [string, () => Promise<void>][] = [
  ["GET /api/tips returns 200 and an array", async () => {
    const r = await api("/api/tips");
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  }],
  ["GET /api/dentists returns 200 and an array", async () => {
    const r = await api("/api/dentists");
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  }],
  ["GET /api/dentists/cities returns 200 and an array", async () => {
    const r = await api("/api/dentists/cities");
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  }],
  ["GET /api/teeth-check/symptoms returns the 7 symptoms", async () => {
    const r = await api("/api/teeth-check/symptoms");
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(7);
  }],
  ["GET /api/children without a token returns 401", async () => {
    expect((await api("/api/children")).status).toBe(401);
  }],
  ["POST /api/metrics/web with no samples returns ok", async () => {
    const r = await api("/api/metrics/web", { method: "POST", body: { samples: [] } });
    expect(r.body).toEqual({ ok: true });
  }],
];

describe("repeat runs", () => {
  for (const [name, fn] of checks) {
    for (let i = 1; i <= N; i++) {
      it(`[repeat ${i}] ${name}`, fn);
    }
  }
});
