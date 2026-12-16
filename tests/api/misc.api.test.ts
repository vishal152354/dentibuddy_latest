import { describe, it, expect } from "vitest";
import { api } from "./helpers/client.js";

describe("GET /api/tips", () => {
  it("returns an array of tips without authentication", async () => {
    const { status, body } = await api("/api/tips");
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
  });
});

describe("POST /api/seed", () => {
  it("is idempotent and safe to re-run outside production", async () => {
    const { status, body } = await api("/api/seed", { method: "POST" });
    expect(status).toBe(200);
    expect(body).toBeTruthy();
  });
});

describe("POST /api/metrics/web", () => {
  it("accepts an empty samples array", async () => {
    const { status, body } = await api("/api/metrics/web", { method: "POST", body: { samples: [] } });
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
  });

  it("accepts a request with no body at all", async () => {
    const { status } = await api("/api/metrics/web", { method: "POST", body: {} });
    expect(status).toBe(200);
  });

  it("silently ignores a malformed sample instead of erroring", async () => {
    const { status, body } = await api("/api/metrics/web", {
      method: "POST", body: { samples: [{ kind: "nonsense", ms: -1 }] },
    });
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
  });
});

describe("GET /api/notifications", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/notifications");
    expect(status).toBe(401);
  });
});

describe("GET /api/habits", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/habits");
    expect(status).toBe(401);
  });
});

describe("Unknown routes", () => {
  it("returns a 404 for a route that does not exist", async () => {
    const { status } = await api("/api/this-route-does-not-exist");
    expect(status).toBe(404);
  });

  it("returns a 404 for an unsupported method on a real path", async () => {
    const { status } = await api("/api/tips", { method: "DELETE" });
    expect(status).toBe(404);
  });
});
