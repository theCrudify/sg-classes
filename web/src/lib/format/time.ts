const TZ = 'Asia/Jakarta';
const WIB_OFFSET_MS = 7 * 3_600_000;

function intlLocale(locale: string) {
  return locale === 'id' ? 'id-ID' : 'en-GB';
}

/** "Thu, 3 Dec 2026" / "Kam, 3 Des 2026" in WIB. */
export function formatDate(iso: string, locale: string): string {
  const parts = new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value.replace('.', '') ?? '';
  return `${get('weekday')}, ${get('day')} ${get('month')} ${get('year')}`;
}

/** "14:00" in English, "14.00" in Indonesian, always WIB. */
export function formatClock(iso: string, locale: string): string {
  const hm = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
  return locale === 'id' ? hm.replace(':', '.') : hm;
}

/** "Thu, 3 Dec 2026 · 14:00–15:30 WIB" (A3.1). */
export function formatRange(startIso: string, endIso: string, locale: string): string {
  return `${formatDate(startIso, locale)} · ${formatClock(startIso, locale)}–${formatClock(endIso, locale)} WIB`;
}

export function formatDateTime(iso: string, locale: string): string {
  return `${formatDate(iso, locale)} · ${formatClock(iso, locale)} WIB`;
}

/** "December 2026" / "Desember 2026" from YYYY-MM. */
export function formatMonth(key: string, locale: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y!, m! - 1, 1)));
}

/**
 * A datetime-local value ("2026-12-03T14:00") is always read as WIB, whatever the
 * browser's zone, and sent with an explicit +07:00 offset (C3).
 */
export function wibLocalToIso(local: string): string {
  return `${local.length === 16 ? `${local}:00` : local}+07:00`;
}

/** ISO instant → datetime-local value in WIB. */
export function isoToWibLocal(iso: string): string {
  return new Date(new Date(iso).getTime() + WIB_OFFSET_MS).toISOString().slice(0, 16);
}

/** The current month key in WIB. */
export function currentMonthKey(now = new Date()): string {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 7);
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Whether an instant is still ahead (server render time). */
export function isFuture(iso: string): boolean {
  return new Date(iso).getTime() > Date.now();
}

/** Now as ISO (server render time). */
export function nowIso(): string {
  return new Date().toISOString();
}

/** The first instant of the WIB month `offset` months from now, as ISO. */
export function monthStartIso(offset = 0): string {
  const key = shiftMonth(currentMonthKey(), offset);
  return new Date(`${key}-01T00:00:00+07:00`).toISOString();
}
