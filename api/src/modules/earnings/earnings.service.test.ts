import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import type { EarningLineRow, IEarningsRepository, NewEarning, StatementRow } from './earnings.repository.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { EarningsService } from './earnings.service.js';

const line = (id: string, minutes: number, rate: bigint, tutor = 'ayu'): EarningLineRow => ({
  lesson_id: id,
  class_id: 'math',
  starts_at: new Date('2026-11-10T07:00Z'),
  ends_at: new Date(new Date('2026-11-10T07:00Z').getTime() + minutes * 60_000),
  tutor_id: tutor,
  tutor_name: tutor,
  rate,
});

function setup(rows: EarningLineRow[]) {
  const inserted: NewEarning[][] = [];
  const earnings = {
    lessonsForLogbook: async () => rows,
    insert: async (lines: NewEarning[]) => (inserted.push(lines), lines.length),
  } as unknown as IEarningsRepository;
  return {
    inserted,
    earnings,
    service: new EarningsService(
      new FakeUnitOfWork({ earnings }),
      new FixedClock(new Date('2026-12-03T00:00Z')),
    ),
  };
}

describe('EarningsService', () => {
  it('preview and post produce the same lines and total', async () => {
    const t = setup([line('l1', 90, 100000n), line('l2', 45, 100000n, 'bima')]);
    const preview = await t.service.previewLines('b1');
    expect(preview.total).toBe(225000);
    const posted = await t.service.post({ earnings: t.earnings }, 'b1', new Date());
    expect(posted).toEqual(preview);
    expect(t.inserted[0]).toEqual([
      { lessonId: 'l1', classId: 'math', tutorId: 'ayu', minutes: 90, rate: 100000n, amount: 150000n },
      { lessonId: 'l2', classId: 'math', tutorId: 'bima', minutes: 45, rate: 100000n, amount: 75000n },
    ]);
  });

  it('sums the statement over every lesson and pages the lines separately', async () => {
    const at = (day: number, earned: bigint | null, hasEntry: boolean, cls = 'Math'): StatementRow => ({
      lesson_id: `l${day}`,
      class_name: cls,
      starts_at: new Date(`2026-12-0${day}T01:00Z`),
      ends_at: new Date(`2026-12-0${day}T02:00Z`),
      rate: 100000n,
      has_entry: hasEntry,
      earned,
    });
    // Clock is 3 Dec 00:00Z: day 1 approved, day 2 taught without entry, days 4 and 5 upcoming.
    const rows = [
      at(1, 100000n, true),
      at(2, null, false, 'Science'),
      at(4, null, false),
      at(5, null, false),
    ];
    const earnings = {
      statement: async () => rows,
      totals: async () => ({ month_approved: 100000n, all_time_approved: 300000n }),
    } as unknown as IEarningsRepository;
    const service = new EarningsService(
      new FakeUnitOfWork({ earnings }),
      new FixedClock(new Date('2026-12-03T00:00Z')),
    );
    const tutor = { id: 'ayu' } as AuthUser;
    expect(await service.statement(tutor, '2026-12')).toMatchObject({
      monthPending: 300000,
      monthUpcoming: 200000,
      upcomingLessons: 2,
      monthTaughtPending: 100000,
      awaitingEntryLessons: 1,
    });
    const page = await service.lines(tutor, {
      month: '2026-12',
      sort: 'status',
      dir: 'asc',
      page: 1,
      limit: 2,
    });
    expect(page).toMatchObject({ total: 4, page: 1, limit: 2 });
    expect(page.items.map((l) => l.status)).toEqual(['upcoming', 'upcoming']);
    const found = await service.lines(tutor, { q: 'sci', sort: 'startsAt', dir: 'asc', page: 1, limit: 10 });
    expect(found.items.map((l) => l.lessonId)).toEqual(['l2']);
  });
});
