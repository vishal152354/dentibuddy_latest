import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs } from "./helpers/client.js";
import { NON_EXISTENT_ID as X } from "./helpers/fixtures.js";

// Every route behind requireAuth, with a body that would otherwise be valid enough to reach the handler.
const PROTECTED: [string, string, unknown?][] = [
  ["GET", "/api/auth/me"],
  ["PATCH", "/api/auth/me", { city: "Pune" }],
  ["GET", "/api/children"],
  ["POST", "/api/children", { name: "Kid" }],
  ["DELETE", `/api/children/${X}`],
  ["POST", `/api/dentists/${X}/reviews`, { rating: 5 }],
  ["GET", `/api/dentists/${X}/can-review`],
  ["GET", "/api/appointments"],
  ["POST", "/api/appointments", { child_id: X, dentist_id: X, appointment_date: "2031-01-01", appointment_time: "10:00" }],
  ["PATCH", `/api/appointments/${X}`, { status: "cancelled" }],
  ["GET", "/api/admin/doctors"],
  ["POST", "/api/admin/doctors", { name: "N", clinic_name: "C", city: "X", login_email: "a@b.c", login_password: "secret1" }],
  ["PUT", `/api/admin/doctors/${X}`, { name: "N" }],
  ["DELETE", `/api/admin/doctors/${X}`],
  ["GET", "/api/admin/appointments"],
  ["PATCH", `/api/admin/appointments/${X}`, { status: "confirmed" }],
  ["GET", "/api/admin/children"],
  ["GET", "/api/admin/metrics"],
  ["GET", "/api/doctor/profile"],
  ["PATCH", "/api/doctor/profile", { bio: "x" }],
  ["GET", "/api/doctor/appointments"],
  ["PATCH", `/api/doctor/appointments/${X}`, { status: "confirmed" }],
  ["GET", "/api/patient/history"],
  ["POST", "/api/report-explainer", { image: "data:image/png;base64,AAAA" }],
  ["GET", "/api/notifications"],
  ["POST", "/api/notifications/read-all"],
  ["PATCH", `/api/notifications/${X}/read`],
  ["GET", "/api/habits"],
  ["POST", "/api/habits/log", { child_id: X, habits: ["brush"] }],
  ["POST", "/api/teeth-check", { image: "data:image/png;base64,AAAA" }],
  ["GET", "/api/teeth-checks"],
];

describe("protected routes reject a request with no token", () => {
  for (const [method, path, body] of PROTECTED) {
    it(`${method} ${path} -> 401 without a token`, async () => {
      const res = await api(path, { method, body });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Unauthorized");
    });
  }
});

describe("protected routes reject a forged token", () => {
  // Structurally a JWT, but signed with a key the server doesn't have.
  const forged =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
    "eyJ1c2VySWQiOiI1MDdmMWY3N2JjZjg2Y2Q3OTk0MzkwMTEiLCJlbWFpbCI6ImFkbWluQGRlbnRpYnVkZHkuY29tIiwicm9sZSI6ImFkbWluIn0." +
    "c2lnbmF0dXJlLXRoYXQtd2lsbC1ub3QtdmVyaWZ5";
  for (const [method, path, body] of PROTECTED) {
    it(`${method} ${path} -> 401 with a forged admin token`, async () => {
      const res = await api(path, { method, body, token: forged });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Invalid token");
    });
  }
});

describe("role-restricted routes", () => {
  const tokens: Record<string, string> = {};
  beforeAll(async () => {
    tokens.patient = await loginAs("patient");
    tokens.doctor = await loginAs("doctor");
    tokens.admin = await loginAs("admin");
  });

  const adminOnly = PROTECTED.filter(([, p]) => p.startsWith("/api/admin/"));
  for (const role of ["patient", "doctor"]) {
    for (const [method, path, body] of adminOnly) {
      it(`${method} ${path} -> 403 for a ${role}`, async () => {
        const res = await api(path, { method, body, token: tokens[role] });
        expect(res.status).toBe(403);
      });
    }
  }

  const doctorOnly = PROTECTED.filter(([, p]) => p.startsWith("/api/doctor/"));
  for (const role of ["patient", "admin"]) {
    for (const [method, path, body] of doctorOnly) {
      it(`${method} ${path} -> 403 for a ${role}`, async () => {
        const res = await api(path, { method, body, token: tokens[role] });
        expect(res.status).toBe(403);
      });
    }
  }

  it(`POST /api/dentists/:id/reviews -> 403 for an admin (patient-only)`, async () => {
    const res = await api(`/api/dentists/${X}/reviews`, { method: "POST", body: { rating: 5 }, token: tokens.admin });
    expect(res.status).toBe(403);
  });
});

describe("public routes need no token", () => {
  const PUBLIC: [string, string, unknown?][] = [
    ["GET", "/api/tips"],
    ["GET", "/api/dentists"],
    ["GET", "/api/dentists/cities"],
    ["GET", `/api/dentists/${X}/booked-slots?date=2031-01-01`],
    ["GET", `/api/dentists/${X}/reviews`],
    ["GET", "/api/teeth-check/symptoms"],
    ["POST", "/api/metrics/web", { samples: [] }],
  ];
  for (const [method, path, body] of PUBLIC) {
    it(`${method} ${path} -> 200 without a token`, async () => {
      const res = await api(path, { method, body });
      expect(res.status).toBe(200);
    });
  }
  it("GET /api/dentists/:id -> 404 (not 401) for an unknown id without a token", async () => {
    expect((await api(`/api/dentists/${X}`)).status).toBe(404);
  });
});

describe("Authorization header formats", () => {
  let good: string;
  beforeAll(async () => { good = await loginAs("patient"); });

  const raw = async (header: string) => {
    const { BASE_URL } = await import("./helpers/client.js");
    return (await fetch(`${BASE_URL}/api/auth/me`, { headers: { Authorization: header } })).status;
  };
  it("accepts 'Bearer <token>'", async () => { expect(await raw(`Bearer ${good}`)).toBe(200); });
  it("rejects lowercase 'bearer <token>'", async () => { expect(await raw(`bearer ${good}`)).toBe(401); });
  it("rejects the Basic scheme", async () => { expect(await raw(`Basic ${good}`)).toBe(401); });
  it("rejects a raw token with no scheme", async () => { expect(await raw(good)).toBe(401); });
  it("rejects a token with its signature cut off", async () => {
    expect(await raw(`Bearer ${good.split(".").slice(0, 2).join(".")}.`)).toBe(401);
  });
  it("rejects a token whose payload was edited to claim admin", async () => {
    const [h, p, s] = good.split(".");
    const claims = JSON.parse(Buffer.from(p, "base64url").toString());
    const edited = Buffer.from(JSON.stringify({ ...claims, role: "admin" })).toString("base64url");
    expect(await raw(`Bearer ${h}.${edited}.${s}`)).toBe(401);
  });
  it("rejects an unsigned alg:none token", async () => {
    const [, p] = good.split(".");
    const none = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    expect(await raw(`Bearer ${none}.${p}.`)).toBe(401);
  });
});
