import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs, TINY_PNG_DATA_URL } from "./helpers/client.js";

let token: string;

beforeAll(async () => {
  token = await loginAs("patient");
});

describe("GET /api/teeth-check/symptoms", () => {
  it("returns the symptom catalogue without authentication", async () => {
    const { status, body } = await api("/api/teeth-check/symptoms");
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
  });

  it("every symptom entry has an id", async () => {
    const { body } = await api("/api/teeth-check/symptoms");
    expect(body.every((s: any) => typeof s.id === "string" && s.id.length > 0)).toBe(true);
  });
});

describe("POST /api/teeth-check", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/teeth-check", { method: "POST", body: { image: TINY_PNG_DATA_URL } });
    expect(status).toBe(401);
  });

  it("rejects a request with no image", async () => {
    const { status, body } = await api("/api/teeth-check", { method: "POST", token, body: {} });
    expect(status).toBe(400);
    expect(body.error).toMatch(/photo/i);
  });

  it("rejects a non-image data URL", async () => {
    const { status } = await api("/api/teeth-check", {
      method: "POST", token, body: { image: "data:text/plain;base64,aGVsbG8=" },
    });
    expect(status).toBe(400);
  });

  it("rejects a reference to a child that does not belong to the caller", async () => {
    const { status } = await api("/api/teeth-check", {
      method: "POST", token, body: { image: TINY_PNG_DATA_URL, child_id: "000000000000000000000000" },
    });
    expect(status).toBe(404);
  });
});

describe("GET /api/teeth-checks", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/teeth-checks");
    expect(status).toBe(401);
  });

  it("returns an array of the caller's past checks", async () => {
    const { status, body } = await api("/api/teeth-checks", { token });
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});
