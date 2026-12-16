import { describe, it, expect } from "vitest";
import { api, loginAs, DEMO_USERS } from "./helpers/client.js";

function uniqueEmail(prefix: string) {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@dentibuddy-test.com`;
}

describe("POST /api/auth/register", () => {
  it("creates a patient account and returns a token", async () => {
    const { status, body } = await api("/api/auth/register", {
      method: "POST",
      body: { email: uniqueEmail("patient"), password: "testpass123", full_name: "Test Patient" },
    });
    expect(status).toBe(201);
    expect(body.token).toBeTruthy();
    expect(body.user.role).toBe("patient");
  });

  it("rejects a missing email", async () => {
    const { status } = await api("/api/auth/register", { method: "POST", body: { password: "testpass123" } });
    expect(status).toBe(400);
  });

  it("rejects a missing password", async () => {
    const { status } = await api("/api/auth/register", { method: "POST", body: { email: uniqueEmail("x") } });
    expect(status).toBe(400);
  });

  it("rejects a password shorter than 6 characters", async () => {
    const { status, body } = await api("/api/auth/register", {
      method: "POST",
      body: { email: uniqueEmail("short"), password: "123" },
    });
    expect(status).toBe(400);
    expect(body.error).toMatch(/6 characters/i);
  });

  it("rejects a duplicate email", async () => {
    const email = uniqueEmail("dupe");
    await api("/api/auth/register", { method: "POST", body: { email, password: "testpass123" } });
    const { status, body } = await api("/api/auth/register", { method: "POST", body: { email, password: "testpass123" } });
    expect(status).toBe(400);
    expect(body.error).toMatch(/already in use/i);
  });

  it("falls back to patient role for an unrecognised role value", async () => {
    const { body } = await api("/api/auth/register", {
      method: "POST",
      body: { email: uniqueEmail("fallback"), password: "testpass123", role: "superadmin" },
    });
    expect(body.user.role).toBe("patient");
  });

  it("rejects a doctor registration missing clinic_name", async () => {
    const { status, body } = await api("/api/auth/register", {
      method: "POST",
      body: { email: uniqueEmail("doc1"), password: "testpass123", role: "doctor", city: "Chennai" },
    });
    expect(status).toBe(400);
    expect(body.error).toMatch(/clinic name/i);
  });

  it("rejects a doctor registration missing city", async () => {
    const { status, body } = await api("/api/auth/register", {
      method: "POST",
      body: { email: uniqueEmail("doc2"), password: "testpass123", role: "doctor", clinic_name: "Smile Clinic" },
    });
    expect(status).toBe(400);
    expect(body.error).toMatch(/city/i);
  });

  it("creates a doctor account with clinic + city and a usable token", async () => {
    const { status, body } = await api("/api/auth/register", {
      method: "POST",
      body: {
        email: uniqueEmail("doc3"), password: "testpass123", role: "doctor",
        clinic_name: "Bright Smiles Clinic", city: "Mumbai", full_name: "Dr. New",
      },
    });
    expect(status).toBe(201);
    expect(body.user.role).toBe("doctor");

    const me = await api("/api/doctor/profile", { token: body.token });
    expect(me.status).toBe(200);
  });
});

describe("POST /api/auth/login", () => {
  it("logs in the demo patient account", async () => {
    const { status, body } = await api("/api/auth/login", { method: "POST", body: DEMO_USERS.patient });
    expect(status).toBe(200);
    expect(body.token).toBeTruthy();
    expect(body.user.role).toBe("patient");
  });

  it("logs in the demo doctor account", async () => {
    const { status, body } = await api("/api/auth/login", { method: "POST", body: DEMO_USERS.doctor });
    expect(status).toBe(200);
    expect(body.user.role).toBe("doctor");
  });

  it("logs in the demo admin account", async () => {
    const { status, body } = await api("/api/auth/login", { method: "POST", body: DEMO_USERS.admin });
    expect(status).toBe(200);
    expect(body.user.role).toBe("admin");
  });

  it("rejects an unknown email", async () => {
    const { status, body } = await api("/api/auth/login", {
      method: "POST",
      body: { email: "nobody-here@dentibuddy-test.com", password: "whatever123" },
    });
    expect(status).toBe(401);
    expect(body.error).toMatch(/invalid/i);
  });

  it("rejects a wrong password for a real account", async () => {
    const { status } = await api("/api/auth/login", {
      method: "POST",
      body: { email: DEMO_USERS.patient.email, password: "definitely-wrong" },
    });
    expect(status).toBe(401);
  });

  it("rejects a missing password", async () => {
    const { status } = await api("/api/auth/login", { method: "POST", body: { email: DEMO_USERS.patient.email } });
    expect(status).toBe(400);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the current user's profile with a valid token", async () => {
    const token = await loginAs("patient");
    const { status, body } = await api("/api/auth/me", { token });
    expect(status).toBe(200);
    expect(body.email).toBe(DEMO_USERS.patient.email);
  });

  it("rejects a request with no token", async () => {
    const { status } = await api("/api/auth/me");
    expect(status).toBe(401);
  });

  it("rejects a request with a malformed token", async () => {
    const { status } = await api("/api/auth/me", { token: "not-a-real-jwt" });
    expect(status).toBe(401);
  });

  it("rejects a request with an empty bearer token", async () => {
    const { status } = await api("/api/auth/me", { token: "" });
    expect(status).toBe(401);
  });
});

describe("PATCH /api/auth/me", () => {
  it("updates the current user's city", async () => {
    const token = await loginAs("patient");
    const { status, body } = await api("/api/auth/me", { method: "PATCH", token, body: { city: "Bengaluru" } });
    expect(status).toBe(200);
    expect(body.city).toBe("Bengaluru");
  });

  it("rejects an unauthenticated update", async () => {
    const { status } = await api("/api/auth/me", { method: "PATCH", body: { city: "Nowhere" } });
    expect(status).toBe(401);
  });
});
