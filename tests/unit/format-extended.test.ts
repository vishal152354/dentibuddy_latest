import { describe, it, expect } from "vitest";
import { fmtDentist, fmtAppt, fmtNotification } from "../../server/lib/format.js";

const id = (hex: string) => ({ toString: () => hex });

const dentistDoc = (over: Record<string, unknown> = {}) => ({
  _id: id("d1"), name: "Dr. A", specialty: "Pediatric Dentist", clinic_name: "Smile", city: "Chennai",
  address: "1 St", bio: "b", rating: 4.2, num_reviews: 3, experience_years: 9, consultation_fee: 400,
  available_today: true, phone: "999", user_id: id("u1"), ...over,
});

const apptDoc = (over: Record<string, unknown> = {}) => ({
  _id: id("a1"), parent_id: id("p1"), child_id: id("c1"), dentist_id: id("d1"),
  appointment_date: "2026-06-20", appointment_time: "10:00", reason: "Checkup", status: "pending",
  is_emergency: false, createdAt: "2026-06-01T00:00:00.000Z", ...over,
});

const notifDoc = (over: Record<string, unknown> = {}) => ({
  _id: id("n1"), type: "appointment", title: "T", body: "B", link: "/appointments",
  read_at: null, createdAt: "2026-06-01T00:00:00.000Z", ...over,
});

describe("fmtDentist - extra cases", () => {
  it("returns exactly the 14 public fields", () => {
    expect(Object.keys(fmtDentist(dentistDoc())).sort()).toEqual([
      "address", "available_today", "bio", "city", "clinic_name", "consultation_fee", "experience_years",
      "id", "name", "num_reviews", "phone", "rating", "specialty", "user_id",
    ]);
  });
  it("does not leak internal fields like password_hash or __v", () => {
    const out = fmtDentist(dentistDoc({ password_hash: "x", __v: 3, email: "a@b.c" })) as Record<string, unknown>;
    expect(out).not.toHaveProperty("password_hash");
    expect(out).not.toHaveProperty("__v");
    expect(out).not.toHaveProperty("email");
  });
  const numReviews: [unknown, number][] = [[undefined, 0], [null, 0], [0, 0], [7, 7]];
  for (const [input, expected] of numReviews) {
    it(`num_reviews ${String(input)} -> ${expected}`, () => {
      expect(fmtDentist(dentistDoc({ num_reviews: input })).num_reviews).toBe(expected);
    });
  }
  const userIds: [string, unknown, string | null][] = [["undefined", undefined, null], ["null", null, null], ["an ObjectId", id("u9"), "u9"]];
  for (const [label, input, expected] of userIds) {
    it(`user_id given as ${label} -> ${expected}`, () => {
      expect(fmtDentist(dentistDoc({ user_id: input })).user_id).toBe(expected);
    });
  }
  it("stringifies _id via toString()", () => {
    expect(fmtDentist(dentistDoc({ _id: id("507f1f77bcf86cd799439011") })).id).toBe("507f1f77bcf86cd799439011");
  });
  it("keeps available_today=false (does not coerce to undefined)", () => {
    expect(fmtDentist(dentistDoc({ available_today: false })).available_today).toBe(false);
  });
});

describe("fmtAppt - extra cases", () => {
  it("returns exactly the documented keys", () => {
    expect(Object.keys(fmtAppt(apptDoc())).sort()).toEqual([
      "appointment_date", "appointment_time", "child_id", "children", "created_at", "dentist_id", "dentists",
      "id", "is_emergency", "parent_id", "reason", "status",
    ]);
  });
  it("leaves parent_id undefined when it is missing", () => {
    expect(fmtAppt(apptDoc({ parent_id: undefined })).parent_id).toBeUndefined();
  });
  const emergencies: [unknown, boolean][] = [[undefined, false], [null, false], [false, false], [true, true]];
  for (const [input, expected] of emergencies) {
    it(`is_emergency ${String(input)} -> ${expected}`, () => {
      expect(fmtAppt(apptDoc({ is_emergency: input })).is_emergency).toBe(expected);
    });
  }
  for (const status of ["pending", "accepted", "completed", "cancelled", "rejected"]) {
    it(`passes status '${status}' through unchanged`, () => {
      expect(fmtAppt(apptDoc({ status })).status).toBe(status);
    });
  }
  it("maps createdAt to created_at", () => {
    expect(fmtAppt(apptDoc()).created_at).toBe("2026-06-01T00:00:00.000Z");
  });
  it("exposes only name and avatar_emoji of a populated child", () => {
    const child = { _id: id("c2"), name: "Mia", avatar_emoji: "🦷", date_of_birth: "2019-01-01", parent_id: id("p1") };
    expect(fmtAppt(apptDoc({ child_id: child })).children).toEqual({ name: "Mia", avatar_emoji: "🦷" });
  });
  it("exposes only name, clinic_name and city of a populated dentist", () => {
    const dentist = { _id: id("d2"), name: "Dr. B", clinic_name: "C", city: "Pune", phone: "1", consultation_fee: 9 };
    expect(fmtAppt(apptDoc({ dentist_id: dentist })).dentists).toEqual({ name: "Dr. B", clinic_name: "C", city: "Pune" });
  });
  it("uses the populated child's _id as child_id", () => {
    expect(fmtAppt(apptDoc({ child_id: { _id: id("c7"), name: "X", avatar_emoji: "x" } })).child_id).toBe("c7");
  });
  it("uses the populated dentist's _id as dentist_id", () => {
    expect(fmtAppt(apptDoc({ dentist_id: { _id: id("d7"), name: "X", clinic_name: "Y", city: "Z" } })).dentist_id).toBe("d7");
  });
  it("gives children=null when the child reference was deleted (populate -> null)", () => {
    const out = fmtAppt(apptDoc({ child_id: null }));
    expect(out.children).toBeNull();
    expect(out.child_id).toBeUndefined();
  });
  it("gives dentists=null when the dentist reference was deleted (populate -> null)", () => {
    expect(fmtAppt(apptDoc({ dentist_id: null })).dentists).toBeNull();
  });
  it("passes date, time and reason through untouched", () => {
    const out = fmtAppt(apptDoc({ appointment_date: "2027-01-02", appointment_time: "16:30", reason: "Toothache" }));
    expect([out.appointment_date, out.appointment_time, out.reason]).toEqual(["2027-01-02", "16:30", "Toothache"]);
  });
});

describe("fmtNotification - extra cases", () => {
  const readAts: [string, unknown, boolean][] = [
    ["null", null, false], ["undefined", undefined, false], ["a Date", new Date(), true],
    ["an ISO string", "2026-06-02T00:00:00Z", true], ["an empty string", "", false], ["0", 0, false],
  ];
  for (const [label, input, expected] of readAts) {
    it(`read_at as ${label} -> read:${expected}`, () => {
      expect(fmtNotification(notifDoc({ read_at: input })).read).toBe(expected);
    });
  }
  it("returns exactly the documented keys and no raw read_at", () => {
    expect(Object.keys(fmtNotification(notifDoc())).sort()).toEqual(["body", "created_at", "id", "link", "read", "title", "type"]);
  });
  it("maps createdAt to created_at", () => {
    expect(fmtNotification(notifDoc()).created_at).toBe("2026-06-01T00:00:00.000Z");
  });
  for (const type of ["appointment", "reminder", "system"]) {
    it(`passes type '${type}' through unchanged`, () => {
      expect(fmtNotification(notifDoc({ type })).type).toBe(type);
    });
  }
});
