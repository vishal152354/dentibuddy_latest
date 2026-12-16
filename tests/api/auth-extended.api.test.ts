import { describe, it, expect, beforeAll } from "vitest";
import { api, loginAs, DEMO_USERS } from "./helpers/client.js";
import { uniqueEmail, uniqueTag } from "./helpers/fixtures.js";

const register = (body: Record<string, unknown>) => api("/api/auth/register", { method: "POST", body });
const login = (body: Record<string, unknown>) => api("/api/auth/login", { method: "POST", body });

describe("register - password length boundary", () => {
  for (const len of [1, 2, 3, 4, 5]) {
    it(`rejects a ${len}-character password`, async () => {
      const { status, body } = await register({ email: uniqueEmail("pw"), password: "x".repeat(len) });
      expect(status).toBe(400);
      expect(body.error).toMatch(/6 characters/);
    });
  }
  for (const len of [6, 7, 64]) {
    it(`accepts a ${len}-character password`, async () => {
      expect((await register({ email: uniqueEmail("pw"), password: "y".repeat(len) })).status).toBe(201);
    });
  }
});

describe("register - missing credentials", () => {
  const cases: [string, Record<string, unknown>][] = [
    ["empty body", {}],
    ["empty email string", { email: "", password: "testpass123" }],
    ["null email", { email: null, password: "testpass123" }],
    ["empty password string", { email: "e@x.com", password: "" }],
    ["null password", { email: "e@x.com", password: null }],
  ];
  for (const [label, body] of cases) {
    it(`rejects ${label} with 400 'Email and password are required'`, async () => {
      const res = await register(body);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Email and password are required");
    });
  }
});

describe("register - role handling", () => {
  // Only the exact string "doctor" creates a doctor; everything else becomes a patient.
  const toPatient: unknown[] = ["patient", "admin", "ADMIN", "Doctor", "", null, 123, ["doctor"]];
  for (const role of toPatient) {
    it(`role ${JSON.stringify(role)} registers as a patient`, async () => {
      const res = await register({ email: uniqueEmail("role"), password: "testpass123", role });
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe("patient");
    });
  }
  it("a whitespace-only clinic name is rejected for a doctor", async () => {
    const res = await register({ email: uniqueEmail("d"), password: "testpass123", role: "doctor", clinic_name: "   ", city: "Pune" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/clinic name/i);
  });
  it("a whitespace-only city is rejected for a doctor", async () => {
    const res = await register({ email: uniqueEmail("d"), password: "testpass123", role: "doctor", clinic_name: "C", city: "   " });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/city/i);
  });
  it("a patient does not need a clinic or city", async () => {
    expect((await register({ email: uniqueEmail("p"), password: "testpass123", role: "patient" })).status).toBe(201);
  });
});

describe("register - doctor creates a public dentist listing", () => {
  let listing: any;
  let user: any;
  const city = `Regcity${uniqueTag()}`;
  beforeAll(async () => {
    const res = await register({
      email: uniqueEmail("doc"), password: "testpass123", role: "doctor",
      full_name: "  Dr. Listing  ", clinic_name: "  Listing Clinic  ", city: `  ${city}  `,
    });
    user = res.body.user;
    listing = (await api(`/api/dentists?city=${city}`)).body[0];
  });
  it("the new dentist is listed in the public directory", () => { expect(listing).toBeTruthy(); });
  it("the listing's city is trimmed", () => { expect(listing.city).toBe(city); });
  it("the user's city is trimmed too", () => { expect(user.city).toBe(city); });
  it("the clinic name is trimmed", () => { expect(listing.clinic_name).toBe("Listing Clinic"); });
  it("the dentist name is the trimmed full name", () => { expect(listing.name).toBe("Dr. Listing"); });
  it("defaults the specialty to Pediatric Dentist", () => { expect(listing.specialty).toBe("Pediatric Dentist"); });
  it("starts with no rating (null, shown as 'New') and 0 reviews", () => {
    expect(listing.rating).toBeNull();
    expect(listing.num_reviews).toBe(0);
  });
  it("links the listing to the new user", () => { expect(listing.user_id).toBe(user.id); });

  it("keeps a custom specialty", async () => {
    const c = `Spec${uniqueTag()}`;
    await register({ email: uniqueEmail("doc"), password: "testpass123", role: "doctor", clinic_name: "C", city: c, specialty: "Pediatric Orthodontist" });
    expect((await api(`/api/dentists?city=${c}`)).body[0].specialty).toBe("Pediatric Orthodontist");
  });
  it("names the dentist 'Doctor' when no full name is given", async () => {
    const c = `Noname${uniqueTag()}`;
    await register({ email: uniqueEmail("doc"), password: "testpass123", role: "doctor", clinic_name: "C", city: c });
    expect((await api(`/api/dentists?city=${c}`)).body[0].name).toBe("Doctor");
  });
});

describe("register - response shape", () => {
  let res: any;
  const email = uniqueEmail("Shape").replace("Shape", "MiXeD");
  beforeAll(async () => { res = await register({ email, password: "testpass123", full_name: "Shape Test" }); });
  it("returns a three-part JWT", () => { expect(res.body.token.split(".")).toHaveLength(3); });
  it("returns exactly id, email, full_name, role and city for the user", () => {
    expect(Object.keys(res.body.user).sort()).toEqual(["city", "email", "full_name", "id", "role"]);
  });
  it("never returns the password or its hash", () => { expect(JSON.stringify(res.body)).not.toMatch(/testpass123|\$2[aby]\$/); });
  it("stores the email lower-cased", () => { expect(res.body.user.email).toBe(email.toLowerCase()); });
  it("gives a patient an empty city", () => { expect(res.body.user.city).toBe(""); });
  it("keeps the full name", () => { expect(res.body.user.full_name).toBe("Shape Test"); });
  it("rejects re-registering the same email in a different case", async () => {
    const again = await register({ email: email.toUpperCase(), password: "testpass123" });
    expect(again.status).toBe(400);
    expect(again.body.error).toMatch(/already in use/);
  });
  it("can log in with a differently-cased email", async () => {
    expect((await login({ email: email.toUpperCase(), password: "testpass123" })).status).toBe(200);
  });
  it("the returned token works on /api/auth/me", async () => {
    const me = await api("/api/auth/me", { token: res.body.token });
    expect(me.body.email).toBe(email.toLowerCase());
  });
});

describe("login - per demo account", () => {
  for (const role of Object.keys(DEMO_USERS) as (keyof typeof DEMO_USERS)[]) {
    const { email, password } = DEMO_USERS[role];
    it(`${role}: correct password -> 200 with role '${role}'`, async () => {
      const res = await login({ email, password });
      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe(role);
    });
    it(`${role}: wrong password -> 401`, async () => {
      expect((await login({ email, password: password + "x" })).status).toBe(401);
    });
    it(`${role}: upper-case email still logs in`, async () => {
      expect((await login({ email: email.toUpperCase(), password })).status).toBe(200);
    });
    it(`${role}: password is case-sensitive`, async () => {
      expect((await login({ email, password: password.toUpperCase() })).status).toBe(401);
    });
  }
});

describe("login - input validation and enumeration safety", () => {
  it("rejects an empty body with 400", async () => { expect((await login({})).status).toBe(400); });
  it("rejects a missing email with 400", async () => { expect((await login({ password: "x" })).status).toBe(400); });
  it("gives the same error for an unknown email as for a wrong password", async () => {
    const unknown = await login({ email: uniqueEmail("nobody"), password: "whatever1" });
    const wrong = await login({ email: DEMO_USERS.patient.email, password: "whatever1" });
    expect(unknown.body.error).toBe(wrong.body.error);
    expect(unknown.status).toBe(wrong.status);
  });
  it("does not return a token on failure", async () => {
    const res = await login({ email: DEMO_USERS.patient.email, password: "nope-nope" });
    expect(res.body.token).toBeUndefined();
  });
  it("does not return the password hash on success", async () => {
    const res = await login(DEMO_USERS.patient);
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
  });
});

describe("/api/auth/me per role", () => {
  for (const role of Object.keys(DEMO_USERS) as (keyof typeof DEMO_USERS)[]) {
    it(`returns the ${role}'s own email and role`, async () => {
      const me = await api("/api/auth/me", { token: await loginAs(role) });
      expect(me.status).toBe(200);
      expect([me.body.email, me.body.role]).toEqual([DEMO_USERS[role].email, role]);
    });
  }
});

describe("PATCH /api/auth/me - city", () => {
  let token: string;
  beforeAll(async () => {
    const res = await register({ email: uniqueEmail("city"), password: "testpass123" });
    token = res.body.token;
  });
  const cases: [unknown, string][] = [["Chennai", "Chennai"], ["  Pune  ", "Pune"], ["", ""], [undefined, ""]];
  for (const [input, expected] of cases) {
    it(`city ${JSON.stringify(input)} is saved as ${JSON.stringify(expected)}`, async () => {
      const res = await api("/api/auth/me", { method: "PATCH", token, body: input === undefined ? {} : { city: input } });
      expect(res.status).toBe(200);
      expect(res.body.city).toBe(expected);
    });
  }
  it("the saved city persists on a later GET", async () => {
    await api("/api/auth/me", { method: "PATCH", token, body: { city: "Mysuru" } });
    expect((await api("/api/auth/me", { token })).body.city).toBe("Mysuru");
  });
  it("cannot change the role through this endpoint", async () => {
    const res = await api("/api/auth/me", { method: "PATCH", token, body: { city: "X", role: "admin" } });
    expect(res.body.role).toBe("patient");
  });
  it("cannot change the email through this endpoint", async () => {
    const before = (await api("/api/auth/me", { token })).body.email;
    const res = await api("/api/auth/me", { method: "PATCH", token, body: { city: "X", email: "hijack@x.com" } });
    expect(res.body.email).toBe(before);
  });
});
