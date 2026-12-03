const TZ = { timeZone: 'Asia/Jakarta' } as const;

/** Month, day and weekday of a WIB instant, styled as a crisp calendar leaf. */
export function DateChip({ iso, locale }: { iso: string; locale: string }) {
  const d = new Date(iso);
  return (
    <div className="flex w-14 shrink-0 flex-col items-center self-start overflow-hidden rounded-[var(--radius-control)] border border-cloud bg-white text-center shadow-2xs">
      <span className="w-full bg-navy py-0.5 text-[10px] font-semibold tracking-wider text-gold uppercase">
        {d.toLocaleDateString(locale, { ...TZ, month: 'short' })}
      </span>
      <span className="num pt-1.5 text-lg leading-none font-bold text-navy">
        {d.toLocaleDateString(locale, { ...TZ, day: 'numeric' })}
      </span>
      <span className="pt-0.5 pb-1.5 text-[10px] font-medium text-muted">
        {d.toLocaleDateString(locale, { ...TZ, weekday: 'short' })}
      </span>
    </div>
  );
}

/** "14:00–15:30 WIB" for a lesson. */
export function timeRangeWIB(startIso: string, endIso: string): string {
  const hm = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-GB', { ...TZ, hour: '2-digit', minute: '2-digit', hour12: false });
  return `${hm(startIso)}–${hm(endIso)} WIB`;
}
