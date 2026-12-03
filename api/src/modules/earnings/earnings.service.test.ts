import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import type { EarningLineRow, IEarningsRepository, NewEarning } from './earnings.repository.js';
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
});
