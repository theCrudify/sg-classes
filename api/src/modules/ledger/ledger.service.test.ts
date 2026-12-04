import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { STUDENT } from '../../../tests/fakes/settings.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { ILedgerRepository } from './ledger.repository.js';
import type { SettlementService } from './settlement.service.js';
import { LedgerService } from './ledger.service.js';

const LIST = { sort: 'createdAt', dir: 'desc', page: 1, limit: 50 } as const;

function setup(access: boolean) {
  let settled = 0;
  const ledger = {
    search: async () => [
      {
        id: 'h1',
        kind: 'purchase',
        delta_minutes: 720,
        rate_snapshot: 150000n,
        note: null,
        lesson_id: null,
        lesson_starts_at: null,
        invoice_number: 'INV-2026-00001',
        created_at: new Date(),
        class_name: 'Math',
        enrollment_id: 'e1',
        total_count: 1,
      },
    ],
  } as unknown as ILedgerRepository;
  const enrollments = {
    listAccessible: async () => (access ? [{ enrollment_id: 'e1' }] : []),
  } as unknown as IEnrollmentRepository;
  const settlement = { settleDue: async () => void settled++ } as unknown as SettlementService;
  const service = new LedgerService(
    new FakeUnitOfWork({ ledger, enrollments }),
    settlement,
    new FixedClock(new Date()),
    { int: async () => 240 },
  );
  return { service, settled: () => settled };
}

describe('LedgerService', () => {
  it('settles before showing a paid class’s ledger', async () => {
    const t = setup(true);
    const page = await t.service.classLedger(STUDENT, 'math', LIST);
    expect(t.settled()).toBe(1);
    expect(page).toMatchObject({ total: 1, page: 1, limit: 50 });
    expect(page.items[0]).toMatchObject({
      kind: 'purchase',
      deltaMinutes: 720,
      invoiceNumber: 'INV-2026-00001',
    });
  });

  it('hides the ledger of a class the student has not paid for', async () => {
    await expect(setup(false).service.classLedger(STUDENT, 'math', LIST)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('refuses an adjustment larger than the longest lesson before touching the ledger', async () => {
    const admin = { ...STUDENT, role: 'admin' } as typeof STUDENT;
    await expect(setup(true).service.adjust(admin, 'e1', 241, 'Too much')).rejects.toMatchObject({
      code: 'ADJUSTMENT_TOO_LARGE',
      details: { maxMinutes: 240 },
    });
    await expect(setup(true).service.adjust(admin, 'e1', -241, 'Too much')).rejects.toMatchObject({
      code: 'ADJUSTMENT_TOO_LARGE',
    });
  });
});
