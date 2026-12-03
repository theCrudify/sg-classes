import { describe, expect, it } from 'vitest';
import { formatRupiah } from './money';
import { currentMonthKey, formatRange, isoToWibLocal, shiftMonth, wibLocalToIso } from './time';
import { resolveLocale } from '@/i18n/locale';

describe('formatting (A3.1)', () => {
  it('formats Rupiah in id-ID whatever the language', () => {
    expect(formatRupiah(150000)).toBe('Rp150.000');
  });

  it('formats a lesson in WIB in both languages', () => {
    const start = '2026-12-03T07:00:00Z';
    const end = '2026-12-03T08:30:00Z';
    expect(formatRange(start, end, 'en')).toBe('Thu, 3 Dec 2026 · 14:00–15:30 WIB');
    expect(formatRange(start, end, 'id')).toBe('Kam, 3 Des 2026 · 14.00–15.30 WIB');
  });

  it('reads datetime-local as WIB and sends +07:00', () => {
    expect(wibLocalToIso('2026-12-03T14:00')).toBe('2026-12-03T14:00:00+07:00');
    expect(isoToWibLocal('2026-12-03T07:00:00Z')).toBe('2026-12-03T14:00');
    expect(currentMonthKey(new Date('2026-11-30T17:30:00Z'))).toBe('2026-12');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });

  it('resolves the locale: profile, cookie, Accept-Language, English', () => {
    expect(resolveLocale('id', 'en', 'en')).toBe('id');
    expect(resolveLocale(null, 'id', 'en')).toBe('id');
    expect(resolveLocale(null, undefined, 'id-ID,id;q=0.9')).toBe('id');
    expect(resolveLocale(null, undefined, 'fr-FR')).toBe('en');
  });
});
