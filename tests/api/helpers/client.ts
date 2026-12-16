export const BASE_URL = process.env.API_BASE_URL || "http://localhost:3001";

export const DEMO_USERS = {
  admin: { email: "admin@dentibuddy.com", password: "admin123" },
  doctor: { email: "doctor@dentibuddy.com", password: "doctor123" },
  patient: { email: "patient@dentibuddy.com", password: "patient123" },
};

export type ApiResponse<T = any> = { status: number; body: T };

export async function api<T = any>(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<ApiResponse<T>> {
  const { method = "GET", token, body } = options;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let parsed: any = null;
  const text = await res.text();
  try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
  return { status: res.status, body: parsed };
}

export async function loginAs(role: keyof typeof DEMO_USERS): Promise<string> {
  const { email, password } = DEMO_USERS[role];
  const { body } = await api("/api/auth/login", { method: "POST", body: { email, password } });
  if (!body?.token) throw new Error(`Login failed for ${role}: ${JSON.stringify(body)}`);
  return body.token;
}

/** A 1x1 transparent PNG as a data URL, for teeth-check photo-shaped (but not a real tooth) payloads. */
export const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
