import { describe, it, expect } from "vitest";
import { lookupPincode, haversineKm, distanceBetweenPincodesKm } from "../../server/lib/geo.js";

describe("lookupPincode", () => {
  it("resolves a known 6-digit pincode to a location", () => {
    const loc = lookupPincode("110001");
    expect(loc).not.toBeNull();
    expect(loc?.pincode).toBe("110001");
    expect(loc?.lat).toBeCloseTo(28.6333, 2);
    expect(loc?.lon).toBeCloseTo(77.2167, 2);
  });

  it("returns null for an unrecognised but well-formed pincode", () => {
    expect(lookupPincode("999999")).toBeNull();
  });

  it("returns null for a non-6-digit string", () => {
    expect(lookupPincode("12345")).toBeNull();
    expect(lookupPincode("1234567")).toBeNull();
  });

  it("returns null for a non-numeric string", () => {
    expect(lookupPincode("abcdef")).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(lookupPincode("")).toBeNull();
  });
});

describe("haversineKm", () => {
  it("returns 0 for identical coordinates", () => {
    expect(haversineKm({ lat: 28.6, lon: 77.2 }, { lat: 28.6, lon: 77.2 })).toBe(0);
  });

  it("computes a known approximate distance (Delhi to Mumbai, ~1150km great-circle)", () => {
    const delhi = { lat: 28.6139, lon: 77.209 };
    const mumbai = { lat: 19.076, lon: 72.8777 };
    const km = haversineKm(delhi, mumbai);
    expect(km).toBeGreaterThan(1100);
    expect(km).toBeLessThan(1250);
  });

  it("is symmetric", () => {
    const a = { lat: 13.0827, lon: 80.2707 };
    const b = { lat: 12.9716, lon: 77.5946 };
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 10);
  });
});

describe("distanceBetweenPincodesKm", () => {
  it("computes a real distance between two known pincodes", () => {
    const km = distanceBetweenPincodesKm("110001", "110002");
    expect(km).not.toBeNull();
    expect(km as number).toBeGreaterThanOrEqual(0);
    expect(km as number).toBeLessThan(20); // both central Delhi
  });

  it("returns null when either pincode is unrecognised", () => {
    expect(distanceBetweenPincodesKm("110001", "999999")).toBeNull();
    expect(distanceBetweenPincodesKm("999999", "110001")).toBeNull();
  });
});
