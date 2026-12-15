/** Timezone-aware date/time helpers shared by reminders, habits and streaks.
 *  Appointments and habit logs store plain "YYYY-MM-DD"/"HH:mm" strings with no
 *  timezone, interpreted in a configured IANA zone (APP_TIMEZONE) rather than UTC
 *  or the server host's local time. */

export function zonedParts(utcMs: number, tz: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(utcMs)).map((p) => [p.type, p.value])
  );
  return parts as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', string>;
}

/** "2026-10-09" + "10:00" in `tz` → epoch ms */
export function zonedToUtcMs(date: string, time: string, tz: string) {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = zonedParts(guess, tz);
  const offset = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - guess;
  return guess - offset;
}

export function zonedDate(utcMs: number, tz: string) {
  const p = zonedParts(utcMs, tz);
  return `${p.year}-${p.month}-${p.day}`;
}

export function formatTime12(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
