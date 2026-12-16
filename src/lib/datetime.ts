/** Local-time date helpers. Appointment dates/times are plain "YYYY-MM-DD"/"HH:mm" strings in the
 *  clinic's local time, so "today" must come from the local clock — not toISOString(), which is UTC
 *  and is still "yesterday" for India between midnight and 05:30. */

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for the given moment in the device's local time. */
export function localDateISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** "HH:mm" for the given moment in the device's local time. */
export function localTimeHHMM(d: Date = new Date()): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** True if the slot `date` + `time` has already started (or the date is in the past). */
export function isSlotInPast(date: string, time: string, now: Date = new Date()): boolean {
  const today = localDateISO(now);
  if (date < today) return true;
  if (date > today) return false;
  return time <= localTimeHHMM(now);
}

/** Local-time moment of a "YYYY-MM-DD" + "HH:mm" slot, in ms. */
export function slotTimeMs(date: string, time: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = (time || "00:00").split(":").map(Number);
  return new Date(y, m - 1, d, h || 0, mi || 0).getTime();
}

/** Orders appointments by how close their slot is to now (before or after), closest first. */
export function sortByClosestToNow<T extends { appointment_date: string; appointment_time: string }>(
  list: T[],
  now: Date = new Date()
): T[] {
  const t = now.getTime();
  const gap = (a: T) => Math.abs(slotTimeMs(a.appointment_date, a.appointment_time) - t);
  return [...list].sort((a, b) => gap(a) - gap(b));
}

/** Orders appointments for a doctor: today's first (earliest time first), then upcoming days
 *  (nearest first), then past days (most recent first). */
export function sortByNearest<T extends { appointment_date: string; appointment_time: string }>(
  list: T[],
  now: Date = new Date()
): T[] {
  const today = localDateISO(now);
  const bucket = (a: T) => (a.appointment_date === today ? 0 : a.appointment_date > today ? 1 : 2);
  const key = (a: T) => `${a.appointment_date} ${a.appointment_time || ""}`;
  return [...list].sort((a, b) => {
    const ba = bucket(a), bb = bucket(b);
    if (ba !== bb) return ba - bb;
    return ba === 2 ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b));
  });
}
