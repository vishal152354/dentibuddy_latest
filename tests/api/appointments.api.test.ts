import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs } from "./helpers/client.js";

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

  it("books a valid appointment", async () => {
    const { status, body } = await api("/api/appointments", {
      method: "POST", token,
      body: { child_id: childId, dentist_id: dentistId, appointment_date: "2027-03-15", appointment_time: "09:00", reason: "Checkup" },
    });
    expect(status).toBe(201);
    expect(body.status).toBe("pending");
  });

  it("rejects a double-booking of the same dentist/date/time", async () => {
    const { status, body } = await api("/api/appointments", {
      method: "POST", token,
      body: { child_id: childId, dentist_id: dentistId, appointment_date: "2027-03-15", appointment_time: "09:00" },
    });
    expect(status).toBe(400);
    expect(body.error).toMatch(/already booked/i);
  });

  it("allows the same slot on a different date", async () => {
    const { status } = await api("/api/appointments", {
      method: "POST", token,
      body: { child_id: childId, dentist_id: dentistId, appointment_date: "2027-03-16", appointment_time: "09:00" },
    });
    expect(status).toBe(201);
  });

  it("defaults is_emergency to false when not supplied", async () => {
    const { body } = await api("/api/appointments", {
      method: "POST", token,
      body: { child_id: childId, dentist_id: dentistId, appointment_date: "2027-03-17", appointment_time: "09:00" },
    });
    expect(body.is_emergency).toBe(false);
  });

  it("honors an explicit is_emergency:true", async () => {
    const { body } = await api("/api/appointments", {
      method: "POST", token,
      body: { child_id: childId, dentist_id: dentistId, appointment_date: "2027-03-18", appointment_time: "09:00", is_emergency: true },
    });
    expect(body.is_emergency).toBe(true);
  });
});

describe("PATCH /api/appointments/:id", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/appointments/000000000000000000000000", { method: "PATCH", body: { status: "cancelled" } });
    expect(status).toBe(401);
  });

  it("updates the status of the caller's own appointment", async () => {
    const created = await api("/api/appointments", {
      method: "POST", token,
      body: { child_id: childId, dentist_id: dentistId, appointment_date: "2027-03-19", appointment_time: "09:00" },
    });
    const { status, body } = await api(`/api/appointments/${created.body.id}`, { method: "PATCH", token, body: { status: "cancelled" } });
    expect(status).toBe(200);
    expect(body.status).toBe("cancelled");
  });

  it("returns 404 for an appointment that does not belong to the caller", async () => {
    const { status } = await api("/api/appointments/000000000000000000000000", { method: "PATCH", token, body: { status: "cancelled" } });
    expect(status).toBe(404);
  });
});
