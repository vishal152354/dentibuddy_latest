import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs } from "./helpers/client.js";

let adminToken: string;
let patientToken: string;
let doctorToken: string;

beforeAll(async () => {
  adminToken = await loginAs("admin");
  patientToken = await loginAs("patient");
  doctorToken = await loginAs("doctor");
});

describe("GET /api/admin/doctors", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/admin/doctors");
    expect(status).toBe(401);
  });

  it("rejects a patient account", async () => {
    const { status } = await api("/api/admin/doctors", { token: patientToken });
    expect(status).toBe(403);
  });

  it("rejects a doctor account", async () => {
    const { status } = await api("/api/admin/doctors", { token: doctorToken });
    expect(status).toBe(403);
  });

  it("allows an admin account and returns an array", async () => {
    const { status, body } = await api("/api/admin/doctors", { token: adminToken });
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});

describe("GET /api/admin/appointments", () => {
  it("rejects a non-admin account", async () => {
    const { status } = await api("/api/admin/appointments", { token: patientToken });
    expect(status).toBe(403);
  });

  it("allows an admin account", async () => {
    const { status, body } = await api("/api/admin/appointments", { token: adminToken });
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});

describe("GET /api/admin/children", () => {
  it("rejects a non-admin account", async () => {
    const { status } = await api("/api/admin/children", { token: doctorToken });
    expect(status).toBe(403);
  });

  it("allows an admin account", async () => {
    const { status, body } = await api("/api/admin/children", { token: adminToken });
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});

describe("GET /api/admin/metrics", () => {
  it("rejects a non-admin account", async () => {
    const { status } = await api("/api/admin/metrics", { token: patientToken });
    expect(status).toBe(403);
  });

  it("allows an admin account and returns an object", async () => {
    const { status, body } = await api("/api/admin/metrics", { token: adminToken });
    expect(status).toBe(200);
    expect(typeof body).toBe("object");
  });
});

describe("PATCH /api/admin/appointments/:id", () => {
  it("rejects a non-admin account", async () => {
    const { status } = await api("/api/admin/appointments/000000000000000000000000", {
      method: "PATCH", token: patientToken, body: { status: "confirmed" },
    });
    expect(status).toBe(403);
  });

  it("returns 404 for a non-existent appointment even as admin", async () => {
    const { status } = await api("/api/admin/appointments/000000000000000000000000", {
      method: "PATCH", token: adminToken, body: { status: "confirmed" },
    });
    expect(status).toBe(404);
  });
});
