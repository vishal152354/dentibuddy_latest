import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs } from "./helpers/client.js";
import { uniqueDate } from "./helpers/fixtures.js";

let token: string;
let dentistId: string;
let childId: string;

beforeAll(async () => {
  token = await loginAs("patient");
  const dentists = await api("/api/dentists");
  dentistId = dentists.body[0].id;
  const child = await api("/api/children", { method: "POST", token, body: { name: "Appt Test Kid" } });
  childId = child.body.id;
});

describe("GET /api/appointments", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/appointments");
    expect(status).toBe(401);
  });

  it("returns an array for an authenticated patient", async () => {
    const { status, body } = await api("/api/appointments", { token });
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});

describe("POST /api/appointments", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/appointments", { method: "POST", body: {} });
    expect(status).toBe(401);
  });

  it("rejects a request missing required fields", async () => {
    const { status } = await api("/api/appointments", { method: "POST", token, body: { child_id: childId } });
    expect(status).toBe(400);
  });

  it("rejects a double-booking of the same dentist/date/time", async () => {
    // Book a fresh slot first so this test doesn't depend on data left behind by earlier runs
    const slot = { child_id: childId, dentist_id: dentistId, appointment_date: uniqueDate(), appointment_time: "09:00" };
    const first = await api("/api/appointments", { method: "POST", token, body: slot });
    expect(first.status).toBe(201);
    const { status, body } = await api("/api/appointments", { method: "POST", token, body: slot });
    expect(status).toBe(400);
    expect(body.error).toMatch(/already booked/i);
  });
});

describe("PATCH /api/appointments/:id", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/appointments/000000000000000000000000", { method: "PATCH", body: { status: "cancelled" } });
    expect(status).toBe(401);
  });

  it("returns 404 for an appointment that does not belong to the caller", async () => {
    const { status } = await api("/api/appointments/000000000000000000000000", { method: "PATCH", token, body: { status: "cancelled" } });
    expect(status).toBe(404);
  });
});
