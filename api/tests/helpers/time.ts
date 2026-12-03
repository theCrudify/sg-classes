/** A whole-hour instant `hours` from now (negative = past), as ISO; lessons align to 15 minutes. */
export function hoursFromNow(hours: number): Date {
  const d = new Date(Date.now() + hours * 3_600_000);
  d.setUTCMinutes(0, 0, 0);
  return d;
}

export function slot(startHoursFromNow: number, minutes: number) {
  const startsAt = hoursFromNow(startHoursFromNow);
  return {
    startsAt: startsAt.toISOString(),
    endsAt: new Date(startsAt.getTime() + minutes * 60_000).toISOString(),
  };
}

const WIB = 7 * 3_600_000;

/** A lesson `dayOffset` days into the WIB month `monthsAgo` months back, at 14:00 WIB. */
export function monthSlot(monthsAgo: number, dayOffset: number, minutes = 90) {
  const now = new Date(Date.now() + WIB);
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1 + dayOffset, 14) - WIB,
  );
  return {
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + minutes * 60_000).toISOString(),
  };
}

export function monthKey(monthsAgo: number): string {
  const now = new Date(Date.now() + WIB);
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
