import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CSV_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "in-pincodes.csv");

export interface PincodeLocation {
  pincode: string;
  placeName: string;
  state: string;
  lat: number;
  lon: number;
}

let index: Map<string, PincodeLocation> | null = null;

/** Lazily parses server/data/in-pincodes.csv into a pincode -> {lat, lon} lookup, once per process. */
function loadIndex(): Map<string, PincodeLocation> {
  if (index) return index;
  index = new Map();
  const lines = fs.readFileSync(CSV_PATH, "utf8").split(/\r?\n/);
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const [key, placeName, state, lat, lon] = line.split(",");
    const pincode = key?.replace(/^IN\//, "").trim();
    const latNum = Number(lat);
    const lonNum = Number(lon);
    if (!pincode || !Number.isFinite(latNum) || !Number.isFinite(lonNum)) continue;
    // A pincode can span multiple post offices/localities; keep the first entry seen.
    if (!index.has(pincode)) index.set(pincode, { pincode, placeName, state, lat: latNum, lon: lonNum });
  }
  return index;
}

export function lookupPincode(pincode: string): PincodeLocation | null {
  if (!/^\d{6}$/.test(pincode)) return null;
  return loadIndex().get(pincode) ?? null;
}

/** Great-circle distance between two coordinates, in kilometers. */
export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371; // Earth's mean radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLon * sinDLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distance in km between two Indian pincodes, or null if either isn't a recognised pincode. */
export function distanceBetweenPincodesKm(pincodeA: string, pincodeB: string): number | null {
  const a = lookupPincode(pincodeA);
  const b = lookupPincode(pincodeB);
  if (!a || !b) return null;
  return haversineKm(a, b);
}
