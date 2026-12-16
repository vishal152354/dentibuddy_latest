import { api } from "./client.js";

export function uniqueEmail(prefix: string) {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@dentibuddy-test.com`;
}

export function uniqueTag(prefix = "T") {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export type Account = { token: string; id: string; email: string; password: string };

export async function registerPatient(fullName = "API Test Parent"): Promise<Account> {
  const email = uniqueEmail("pt");
  const password = "testpass123";
  const { status, body } = await api("/api/auth/register", { method: "POST", body: { email, password, full_name: fullName } });
  if (status !== 201) throw new Error(`patient register failed: ${status} ${JSON.stringify(body)}`);
  return { token: body.token, id: body.user.id, email, password };
}

export async function registerDoctor(
  opts: { city?: string; clinic?: string; name?: string; specialty?: string } = {}
): Promise<Account & { dentistId: string }> {
  const email = uniqueEmail("dr");
  const password = "testpass123";
  const { status, body } = await api("/api/auth/register", {
    method: "POST",
    body: {
      email, password, role: "doctor",
      full_name: opts.name ?? "Dr. API Test",
      clinic_name: opts.clinic ?? "API Test Clinic",
      city: opts.city ?? "Testville",
      specialty: opts.specialty,
    },
  });
  if (status !== 201) throw new Error(`doctor register failed: ${status} ${JSON.stringify(body)}`);
  const profile = await api("/api/doctor/profile", { token: body.token });
  return { token: body.token, id: body.user.id, email, password, dentistId: profile.body.id };
}

export async function createChild(token: string, name = "API Kid") {
  const { status, body } = await api("/api/children", { method: "POST", token, body: { name } });
  if (status !== 201) throw new Error(`child create failed: ${status} ${JSON.stringify(body)}`);
  return body.id as string;
}

let slotCounter = 0;
/** A future date unique within this process, so bookings never collide. */
export function uniqueDate() {
  slotCounter++;
  const d = new Date(Date.UTC(2030, 0, 1) + (Math.floor(Math.random() * 3000) + slotCounter) * 86400000);
  return d.toISOString().slice(0, 10);
}

export async function book(token: string, childId: string, dentistId: string, date = uniqueDate(), time = "10:00", extra: Record<string, unknown> = {}) {
  return api("/api/appointments", {
    method: "POST", token,
    body: { child_id: childId, dentist_id: dentistId, appointment_date: date, appointment_time: time, ...extra },
  });
}

export const NON_EXISTENT_ID = "507f1f77bcf86cd799439011";
