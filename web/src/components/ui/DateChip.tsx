const TZ = { timeZone: 'Asia/Jakarta' } as const;

/** Month, day and weekday of a WIB instant, as a compact navy block. */
export function DateChip({ iso, locale }: { iso: string; locale: string }) {
  const d = new Date(iso);
  return (
    <div className="flex w-14 shrink-0 flex-col items-center self-start rounded-lg bg-navy py-2 text-white">
      <span className="text-[10px] font-semibold tracking-wide text-gold uppercase">
        {d.toLocaleDateString(locale, { ...TZ, month: 'short' })}
      </span>
      <span className="num text-xl leading-none font-bold">
        {d.toLocaleDateString(locale, { ...TZ, day: 'numeric' })}
      </span>
      <span className="mt-0.5 text-[10px] text-white/70">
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
