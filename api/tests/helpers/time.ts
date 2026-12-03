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
