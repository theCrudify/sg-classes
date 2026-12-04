/** Calendar arithmetic for the scheduling page. Dates are WIB calendar days as 'YYYY-MM-DD'. */
const WIB_MS = 7 * 3_600_000;
const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** The WIB calendar day an instant falls on. */
export function wibDay(iso: string): string {
  return key(new Date(new Date(iso).getTime() + WIB_MS));
}

/** Monday-first weeks covering the month; days of the neighbouring months are marked. */
export function monthGrid(month: string): { day: string; inMonth: boolean }[][] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const weeks: { day: string; inMonth: boolean }[][] = [];
  const cur = new Date(start);
  do {
    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push({ day: key(cur), inMonth: cur.getUTCMonth() === m - 1 });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    weeks.push(week);
  } while (cur.getUTCMonth() === m - 1);
  return weeks;
}

/** WIB wall-clock start and end ('YYYY-MM-DDTHH:mm') for a day, a start time and a length. */
export function lessonTimes(
  day: string,
  time: string,
  minutes: number,
): { startsAt: string; endsAt: string } {
  const [y, mo, d] = day.split('-').map(Number) as [number, number, number];
  const [h, mi] = time.split(':').map(Number) as [number, number];
  const start = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const end = new Date(start.getTime() + minutes * 60_000);
  const local = (x: Date) => `${key(x)}T${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`;
  return { startsAt: local(start), endsAt: local(end) };
}

/** Allowed lesson lengths, from the settings the API reports. */
export function durationOptions(rules: {
  minMinutes: number;
  maxMinutes: number;
  stepMinutes: number;
}): number[] {
  const out: number[] = [];
  const first = Math.ceil(rules.minMinutes / rules.stepMinutes) * rules.stepMinutes;
  for (let m = first; m <= rules.maxMinutes; m += rules.stepMinutes) out.push(m);
  return out;
}

/** A steady colour per class (by its position in the tutor's list); tokens live in globals.css. */
export const classColor = (index: number) => `var(--color-class-${(index % 8) + 1})`;
