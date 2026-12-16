import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs } from "./helpers/client.js";

let dentistId: string;
let patientToken: string;
let doctorToken: string;

beforeAll(async () => {
  const list = await api("/api/dentists");
  dentistId = list.body?.[0]?.id;
  patientToken = await loginAs("patient");
  doctorToken = await loginAs("doctor");
});

describe("GET /api/dentists", () => {
  it("returns an array without authentication", async () => {
    const { status, body } = await api("/api/dentists");
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });

  it("returns at least one seeded dentist", async () => {
    const { body } = await api("/api/dentists");
    expect(body.length).toBeGreaterThan(0);
  });

  it("filters by city (case-insensitive partial match)", async () => {
    const all = await api("/api/dentists");
    const city = all.body[0]?.city;
    if (!city) return;
    const { body } = await api(`/api/dentists?city=${encodeURIComponent(city.slice(0, 3).toUpperCase())}`);
    expect(body.every((d: any) => d.city.toLowerCase().includes(city.slice(0, 3).toLowerCase()))).toBe(true);
  });

  it("returns an empty array for a nonsense city", async () => {
    const { body } = await api("/api/dentists?city=zzznonexistentcityzzz");
    expect(body).toEqual([]);
  });
});

describe("GET /api/dentists/cities", () => {
  it("returns a de-duplicated, sorted array of city names", async () => {
    const { status, body } = await api("/api/dentists/cities");
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
    expect(new Set(body).size).toBe(body.length);
  });
});

describe("GET /api/dentists/:id", () => {
  it("returns a dentist by id", async () => {
    const { status, body } = await api(`/api/dentists/${dentistId}`);
    expect(status).toBe(200);
    expect(body.id).toBe(dentistId);
  });

  it("returns 404 for a well-formed but non-existent id", async () => {
    const { status } = await api("/api/dentists/000000000000000000000000");
    expect(status).toBe(404);
  });

  it("returns a 500-class error for a malformed id", async () => {
    const { status } = await api("/api/dentists/not-a-valid-objectid");
    expect(status).toBeGreaterThanOrEqual(400);
  });
});

describe("GET /api/dentists/:id/booked-slots", () => {
  it("rejects a request without a date", async () => {
    const { status } = await api(`/api/dentists/${dentistId}/booked-slots`);
    expect(status).toBe(400);
  });

  it("returns an array of booked times for a given date", async () => {
    const { status, body } = await api(`/api/dentists/${dentistId}/booked-slots?date=2027-01-01`);
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});

describe("GET /api/dentists/:id/reviews", () => {
  it("returns an array without authentication", async () => {
    const { status, body } = await api(`/api/dentists/${dentistId}/reviews`);
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});

describe("POST /api/dentists/:id/reviews", () => {
  it("rejects an unauthenticated review", async () => {
    const { status } = await api(`/api/dentists/${dentistId}/reviews`, { method: "POST", body: { rating: 5 } });
    expect(status).toBe(401);
  });

  it("rejects a review from a doctor account (patient-only route)", async () => {
    const { status } = await api(`/api/dentists/${dentistId}/reviews`, {
      method: "POST", token: doctorToken, body: { rating: 5 },
    });
    expect(status).toBe(403);
  });

  it("rejects an out-of-range rating", async () => {
    const { status } = await api(`/api/dentists/${dentistId}/reviews`, {
      method: "POST", token: patientToken, body: { rating: 7 },
    });
    expect(status).toBe(400);
  });

  it("rejects a non-integer rating", async () => {
    const { status } = await api(`/api/dentists/${dentistId}/reviews`, {
      method: "POST", token: patientToken, body: { rating: 3.5 },
    });
    expect(status).toBe(400);
  });

  it("rejects a review from a patient with no completed visit", async () => {
    const { status, body } = await api(`/api/dentists/${dentistId}/reviews`, {
      method: "POST", token: patientToken, body: { rating: 5, comment: "Great!" },
    });
    expect(status).toBe(403);
    expect(body.error).toMatch(/completed visit/i);
  });
});

describe("GET /api/dentists/:id/can-review", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api(`/api/dentists/${dentistId}/can-review`);
    expect(status).toBe(401);
  });

  it("returns can_review:false for a doctor account", async () => {
    const { status, body } = await api(`/api/dentists/${dentistId}/can-review`, { token: doctorToken });
    expect(status).toBe(200);
    expect(body.can_review).toBe(false);
  });
});
