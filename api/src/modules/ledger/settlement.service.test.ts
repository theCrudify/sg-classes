import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { fakeSettings } from '../../../tests/fakes/settings.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { DueLesson, ISettlementRepository } from './settlement.repository.js';
import { SettlementService } from './settlement.service.js';

const now = new Date('2026-12-03T03:00:00Z');

function setup(locked = false) {
  const calls: string[] = [];
  const due: DueLesson[] = [
    {
      id: 'l1',
      class_id: 'math',
      starts_at: new Date('2026-12-02T07:00Z'),
      ends_at: new Date('2026-12-02T08:30Z'),
    },
  ];
  const settlement: ISettlementRepository = {
    tryLock: async () => !locked,
    lock: async () => void calls.push('lock'),
    dueLessons: async () => due,
    debitLesson: async (_l, minutes) => (calls.push(`debit:${minutes}`), 2),
    markSettled: async (id) => void calls.push(`settled:${id}`),
    exhaustEmpty: async (hold) => (calls.push(`exhaust:${hold.toISOString()}`), []),
    issueTopUps: async (threshold) => (calls.push(`topups:${threshold}`), []),
    endExpiredExhausted: async () => 0,
  };
  const enrollments = { expireUnpaidHolds: async () => 1 } as unknown as IEnrollmentRepository;
  const clock = new FixedClock(now);
  return {
    calls,
    service: new SettlementService(
      new FakeUnitOfWork({ settlement, enrollments }),
      fakeSettings({ low_balance_minutes: 120 }, clock),
      clock,
    ),
  };
}

describe('SettlementService', () => {
  it('debits each due lesson by its duration, exhausts at a 7-day hold and tops up below the threshold setting', async () => {
    const { calls, service } = setup();
    const result = await service.settleDue();
    expect(result).toMatchObject({ lessonsSettled: 1, debits: 2, expiredHolds: 1 });
    expect(calls).toContain('debit:90');
    expect(calls).toContain('settled:l1');
    expect(calls).toContain('exhaust:2026-12-10T03:00:00.000Z');
    expect(calls).toContain('topups:120');
  });

  it('skips when another run holds the lock, but a payment waits for it', async () => {
    expect((await setup(true).service.settleDue()).skipped).toBe(true);
    const { calls, service } = setup(true);
    await service.settleClass('math');
    expect(calls[0]).toBe('lock');
  });
});
