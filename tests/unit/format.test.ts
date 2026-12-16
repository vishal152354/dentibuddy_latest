import { describe, it, expect } from "vitest";
import { fmtDentist, fmtAppt, fmtNotification } from "../../server/lib/format.js";

function fakeId(hex = "507f1f77bcf86cd799439011") {
  return { toString: () => hex };
}

describe("fmtDentist", () => {
  it("shapes a full dentist document", () => {
    const doc = {
      _id: fakeId("a1"), name: "Dr. Test", specialty: "Pediatric Dentist",
      clinic_name: "Test Clinic", city: "Chennai", address: "1 Main St", pincode: "600001",
      bio: "bio", rating: 4.5, num_reviews: 3, experience_years: 5,
      consultation_fee: 500, available_today: true, phone: "123", user_id: fakeId("u1"),
    };
    expect(fmtDentist(doc)).toEqual({
      id: "a1", name: "Dr. Test", specialty: "Pediatric Dentist",
      clinic_name: "Test Clinic", city: "Chennai", address: "1 Main St", pincode: "600001",
      bio: "bio", rating: 4.5, num_reviews: 3, experience_years: 5,
      consultation_fee: 500, available_today: true, phone: "123", user_id: "u1",
    });
  });

  it("defaults num_reviews to 0 when missing", () => {
    const doc = { _id: fakeId(), name: "D", specialty: "S", clinic_name: "C", city: "Ct", address: "", bio: "", rating: null, experience_years: 0, consultation_fee: 0, available_today: false, phone: "", user_id: null };
    expect(fmtDentist(doc).num_reviews).toBe(0);
  });

  it("maps a missing user_id to null rather than throwing", () => {
    const doc = { _id: fakeId(), name: "D", specialty: "S", clinic_name: "C", city: "Ct", address: "", bio: "", rating: null, num_reviews: 0, experience_years: 0, consultation_fee: 0, available_today: false, phone: "", user_id: null };
    expect(fmtDentist(doc).user_id).toBeNull();
  });

  it("passes through a null rating for an unrated new dentist", () => {
    const doc = { _id: fakeId(), name: "D", specialty: "S", clinic_name: "C", city: "Ct", address: "", bio: "", rating: null, num_reviews: 0, experience_years: 0, consultation_fee: 0, available_today: false, phone: "", user_id: null };
    expect(fmtDentist(doc).rating).toBeNull();
  });

  it("defaults pincode to an empty string when missing", () => {
    const doc = { _id: fakeId(), name: "D", specialty: "S", clinic_name: "C", city: "Ct", address: "", bio: "", rating: null, num_reviews: 0, experience_years: 0, consultation_fee: 0, available_today: false, phone: "", user_id: null };
    expect(fmtDentist(doc).pincode).toBe("");
  });
});

describe("fmtAppt", () => {
  it("shapes an appointment with populated child and dentist", () => {
    const doc = {
      _id: fakeId("appt1"), parent_id: fakeId("p1"),
      child_id: { _id: fakeId("c1"), name: "Kid", avatar_emoji: "🧒" },
      dentist_id: { _id: fakeId("d1"), name: "Dr. X", clinic_name: "Clinic", city: "City" },
      appointment_date: "2026-06-15", appointment_time: "10:00", reason: "checkup",
      status: "confirmed", is_emergency: false, createdAt: "2026-06-01T00:00:00Z",
    };
    const out = fmtAppt(doc);
    expect(out.id).toBe("appt1");
    expect(out.child_id).toBe("c1");
    expect(out.dentist_id).toBe("d1");
    expect(out.children).toEqual({ name: "Kid", avatar_emoji: "🧒" });
    expect(out.dentists).toEqual({ name: "Dr. X", clinic_name: "Clinic", city: "City" });
  });

  it("falls back to raw ids when child/dentist are not populated", () => {
    const doc = {
      _id: fakeId("appt2"), parent_id: fakeId("p1"),
      child_id: fakeId("c2"), dentist_id: fakeId("d2"),
      appointment_date: "2026-06-16", appointment_time: "11:00", reason: "",
      status: "pending",
    };
    const out = fmtAppt(doc);
    expect(out.child_id).toBe("c2");
    expect(out.dentist_id).toBe("d2");
    expect(out.children).toBeNull();
    expect(out.dentists).toBeNull();
  });

  it("defaults is_emergency to false when absent", () => {
    const doc = {
      _id: fakeId("appt3"), parent_id: fakeId("p1"), child_id: fakeId("c3"), dentist_id: fakeId("d3"),
      appointment_date: "2026-06-17", appointment_time: "09:00", reason: "", status: "pending",
    };
    expect(fmtAppt(doc).is_emergency).toBe(false);
  });

  it("preserves an explicit is_emergency=true", () => {
    const doc = {
      _id: fakeId("appt4"), parent_id: fakeId("p1"), child_id: fakeId("c4"), dentist_id: fakeId("d4"),
      appointment_date: "2026-06-18", appointment_time: "09:00", reason: "", status: "pending", is_emergency: true,
    };
    expect(fmtAppt(doc).is_emergency).toBe(true);
  });

  it("defaults decline_reason to null when absent", () => {
    const doc = {
      _id: fakeId("appt5"), parent_id: fakeId("p1"), child_id: fakeId("c5"), dentist_id: fakeId("d5"),
      appointment_date: "2026-06-19", appointment_time: "09:00", reason: "", status: "pending",
    };
    expect(fmtAppt(doc).decline_reason).toBeNull();
  });

  it("preserves an explicit decline_reason", () => {
    const doc = {
      _id: fakeId("appt6"), parent_id: fakeId("p1"), child_id: fakeId("c6"), dentist_id: fakeId("d6"),
      appointment_date: "2026-06-20", appointment_time: "09:00", reason: "", status: "cancelled",
      decline_reason: "Fully booked that day",
    };
    expect(fmtAppt(doc).decline_reason).toBe("Fully booked that day");
  });
});

describe("fmtNotification", () => {
  it("shapes an unread notification", () => {
    const doc = {
      _id: fakeId("n1"), type: "appointment_reminder", title: "Visit soon",
      body: "Your visit is soon", link: "/appointments", read_at: null, createdAt: "2026-06-01T00:00:00Z",
    };
    const out = fmtNotification(doc);
    expect(out.id).toBe("n1");
    expect(out.read).toBe(false);
  });

  it("marks read:true when read_at is set", () => {
    const doc = {
      _id: fakeId("n2"), type: "appointment_reminder", title: "t", body: "b", link: null,
      read_at: new Date("2026-06-01T00:00:00Z"), createdAt: "2026-06-01T00:00:00Z",
    };
    expect(fmtNotification(doc).read).toBe(true);
  });

  it("passes through a null link unchanged", () => {
    const doc = { _id: fakeId("n3"), type: "t", title: "t", body: "b", link: null, read_at: null, createdAt: "x" };
    expect(fmtNotification(doc).link).toBeNull();
  });
});
