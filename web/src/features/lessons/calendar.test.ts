import { describe, expect, it } from 'vitest';
import { durationOptions, lessonTimes, monthGrid, wibDay } from './calendar';

describe('calendar', () => {
  it('reads the WIB day of an instant', () => {
    expect(wibDay('2026-11-30T17:30:00Z')).toBe('2026-12-01'); // 00:30 WIB
    expect(wibDay('2026-11-30T16:59:00Z')).toBe('2026-11-30');
  });
  it('lays a month out in Monday-first weeks', () => {
    const weeks = monthGrid('2026-12'); // 1 Dec 2026 is a Tuesday
    expect(weeks[0]![0]).toEqual({ day: '2026-11-30', inMonth: false });
    expect(weeks[0]![1]).toEqual({ day: '2026-12-01', inMonth: true });
    expect(weeks.flat().filter((d) => d.inMonth)).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
  it('computes the end from a start time and a length, across midnight too', () => {
    expect(lessonTimes('2026-11-10', '14:00', 90)).toEqual({
      startsAt: '2026-11-10T14:00',
      endsAt: '2026-11-10T15:30',
    });
    expect(lessonTimes('2026-12-31', '23:00', 90)).toEqual({
      startsAt: '2026-12-31T23:00',
      endsAt: '2027-01-01T00:30',
    });
  });
  it('offers every allowed length', () => {
    expect(durationOptions({ minMinutes: 30, maxMinutes: 120, stepMinutes: 15 })).toEqual([
      30, 45, 60, 75, 90, 105, 120,
    ]);
  });
});
