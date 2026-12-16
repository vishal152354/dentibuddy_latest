import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs } from "./helpers/client.js";

let token: string;

beforeAll(async () => {
  token = await loginAs("patient");
});

describe("GET /api/children", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/children");
    expect(status).toBe(401);
  });

  it("returns an array for an authenticated patient", async () => {
    const { status, body } = await api("/api/children", { token });
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });
});

describe("POST /api/children", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/children", { method: "POST", body: { name: "Kid" } });
    expect(status).toBe(401);
  });

  it("rejects a missing name", async () => {
    const { status } = await api("/api/children", { method: "POST", token, body: { date_of_birth: "2020-01-01" } });
    expect(status).toBe(400);
  });

  it("rejects a blank/whitespace-only name", async () => {
    const { status } = await api("/api/children", { method: "POST", token, body: { name: "   " } });
    expect(status).toBe(400);
  });

  it("creates a child with a valid name", async () => {
    const { status, body } = await api("/api/children", {
      method: "POST", token, body: { name: "API Test Kid", date_of_birth: "2021-05-01", avatar_emoji: "🦷" },
    });
    expect(status).toBe(201);
    expect(body.name).toBe("API Test Kid");
    expect(body.id).toBeTruthy();
  });

  it("defaults avatar_emoji when not provided", async () => {
    const { body } = await api("/api/children", { method: "POST", token, body: { name: "No Emoji Kid" } });
    expect(body.avatar_emoji).toBe("🧒");
  });
});

describe("DELETE /api/children/:id", () => {
  it("rejects an unauthenticated request", async () => {
    const { status } = await api("/api/children/000000000000000000000000", { method: "DELETE" });
    expect(status).toBe(401);
  });

  it("deletes a child owned by the caller", async () => {
    const created = await api("/api/children", { method: "POST", token, body: { name: "To Delete" } });
    const { status, body } = await api(`/api/children/${created.body.id}`, { method: "DELETE", token });
    expect(status).toBe(200);
    expect(body.success).toBe(true);
  });

  it("the deleted child no longer appears in the list", async () => {
    const created = await api("/api/children", { method: "POST", token, body: { name: "To Delete 2" } });
    await api(`/api/children/${created.body.id}`, { method: "DELETE", token });
    const list = await api("/api/children", { token });
    expect(list.body.find((c: any) => c.id === created.body.id)).toBeUndefined();
  });

  it("is idempotent/safe for a non-existent id", async () => {
    const { status, body } = await api("/api/children/000000000000000000000000", { method: "DELETE", token });
    expect(status).toBe(200);
    expect(body.success).toBe(true);
  });
});
