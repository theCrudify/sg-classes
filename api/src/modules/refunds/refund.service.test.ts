import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { ADMIN, FakeAudit } from '../../../tests/fakes/settings.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { ILedgerRepository, NewLedgerEntry } from '../ledger/ledger.repository.js';
import type { IRefundRepository, RefundRow } from './refund.repository.js';
import { RefundService } from './refund.service.js';

function setup(balance: number) {
  const ledger: NewLedgerEntry[] = [];
  const updates: unknown[] = [];
  let row: RefundRow | null = null;
  const refunds = {
    insert: async (r: { minutes: number; rate: bigint; amount: bigint; reason: string }) => {
      row = {
        id: 'r1',
        number: 'CN-2026-00001',
        enrollment_id: 'e1',
        invoice_id: 'i1',
        student_id: 's',
        student_name: 'Citra',
        class_name: 'Math',
        minutes: r.minutes,
        rate_snapshot: r.rate,
        amount: r.amount,
        reason: r.reason,
        status: 'pending',
        created_at: new Date(),
        paid_at: null,
        payment_ref: null,
      };
      return 'r1';
    },
    find: async () => row,
    latestPaid: async () => ({ invoice_id: 'i1', rate_snapshot: 150000n }),
  } as unknown as IRefundRepository;
  const enrollments = {
    lock: async () => ({ id: 'e1', student_id: 's' }),
    update: async (...a: unknown[]) => void updates.push(a),
  } as unknown as IEnrollmentRepository;
  const ledgerRepo = {
    balance: async () => balance,
    insert: async (e: NewLedgerEntry) => void ledger.push(e),
  } as unknown as ILedgerRepository;
  return {
    ledger,
    updates,
    service: new RefundService(
      new FakeUnitOfWork({ refunds, enrollments, ledger: ledgerRepo, audit: new FakeAudit() }),
      new FixedClock(new Date()),
    ),
  };
}

describe('RefundService', () => {
  it('scenario 36: 3 of 6 hours left refund as Rp450,000 with a ledger reversal', async () => {
    const t = setup(360);
    const cn = await t.service.refund(ADMIN, 'e1', 180, 'Moving abroad');
    expect(cn).toMatchObject({ amount: 450000, minutes: 180, number: 'CN-2026-00001' });
    expect(t.ledger[0]).toMatchObject({ kind: 'purchase_reversal', deltaMinutes: -180, refundId: 'r1' });
    expect(t.updates).toHaveLength(0);
  });

  it('refuses more than the balance and ends the enrollment at zero', async () => {
    await expect(setup(180).service.refund(ADMIN, 'e1', 240, 'x')).rejects.toMatchObject({
      code: 'REFUND_EXCEEDS_BALANCE',
    });
    const t = setup(180);
    await t.service.refund(ADMIN, 'e1', 180, 'Leaving');
    expect(t.updates).toHaveLength(1);
  });
});
