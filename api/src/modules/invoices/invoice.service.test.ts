import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { ADMIN, FakeAudit, fakeSettings } from '../../../tests/fakes/settings.js';
import type {
  EnrollmentChange,
  EnrollmentRow,
  IEnrollmentRepository,
} from '../enrollments/enrollment.repository.js';
import type { ILedgerRepository, NewLedgerEntry } from '../ledger/ledger.repository.js';
import type { IInvoiceRepository, InvoiceChange, InvoiceRow } from './invoice.repository.js';
import { InvoiceService } from './invoice.service.js';

const now = new Date('2026-12-03T03:00:00Z');

function setup(status: InvoiceRow['status'], ledgerBalance = 0, otherPaid = 0) {
  let invoice = {
    id: 'i1',
    number: 'INV-2026-00001',
    enrollment_id: 'e1',
    class_id: 'math',
    kind: 'initial',
    hours: 12,
    rate_snapshot: 150000n,
    amount: 1800000n,
    status,
    payment_ref: null,
    credit_applied: 0n,
    amount_due: 1800000n,
    issued_at: now,
    due_at: now,
    created_at: now,
  } as InvoiceRow;
  let enrollment = { id: 'e1', status: 'pending', activated_at: null } as EnrollmentRow;
  const ledger: NewLedgerEntry[] = [];
  const settled: string[] = [];
  const invoices = {
    find: async () => invoice,
    lock: async () => invoice,
    update: async (_id: string, c: InvoiceChange) => {
      invoice = { ...invoice, ...c } as InvoiceRow;
    },
    isMethodEnabled: async () => true,
    countPaid: async () => otherPaid,
  } as unknown as IInvoiceRepository;
  const enrollments = {
    lock: async () => enrollment,
    update: async (_id: string, c: EnrollmentChange) => {
      enrollment = { ...enrollment, ...c } as EnrollmentRow;
    },
  } as unknown as IEnrollmentRepository;
  const ledgerRepo = {
    balance: async () => ledgerBalance,
    insert: async (e: NewLedgerEntry) => {
      ledger.push(e);
    },
    postings: async () => ledger.filter((e) => e.kind === 'purchase').length,
  } as unknown as ILedgerRepository;
  const clock = new FixedClock(now);
  const service = new InvoiceService(
    new FakeUnitOfWork({
      invoices,
      enrollments,
      ledger: ledgerRepo,
      credits: { insert: async () => undefined, balance: async () => 0 },
      audit: new FakeAudit(),
    }),
    fakeSettings({}, clock),
    clock,
    { settleClass: async (id) => void settled.push(id) },
  );
  return { service, ledger, settled, enrollment: () => enrollment, invoice: () => invoice };
}

describe('InvoiceService', () => {
  it('markPaid settles the class first, credits the package and activates the enrollment', async () => {
    const t = setup('unpaid');
    await t.service.markPaid(ADMIN, 'i1', 'bank_transfer', 'TRF-1');
    expect(t.settled).toEqual(['math']);
    expect(t.ledger[0]).toMatchObject({
      kind: 'purchase',
      deltaMinutes: 720,
      posting: 1,
      rateSnapshot: 150000n,
    });
    expect(t.enrollment()).toMatchObject({ status: 'active', activated_at: now, seat_held_until: null });
  });

  it('refuses to pay an invoice that is not unpaid', async () => {
    await expect(setup('void').service.markPaid(ADMIN, 'i1', 'cash', 'x')).rejects.toMatchObject({
      code: 'INVOICE_NOT_UNPAID',
    });
  });

  it('revert posts a reversal and returns the enrollment to pending when no paid hours remain', async () => {
    const t = setup('paid', 720);
    await t.service.revertPayment(ADMIN, 'i1', 'bounced');
    expect(t.ledger[0]).toMatchObject({ kind: 'purchase_reversal', deltaMinutes: -720 });
    expect(t.invoice().status).toBe('unpaid');
    expect(t.enrollment().status).toBe('pending');
    expect(t.enrollment().seat_held_until).toEqual(new Date('2026-12-05T03:00:00Z'));
  });

  it('refuses a revert once hours were used', async () => {
    await expect(setup('paid', 630).service.revertPayment(ADMIN, 'i1', 'x')).rejects.toMatchObject({
      code: 'PAYMENT_ALREADY_CONSUMED',
    });
  });

  it('void ends a pending enrollment so the seat frees', async () => {
    const t = setup('unpaid');
    await t.service.void(ADMIN, 'i1', 'duplicate');
    expect(t.invoice().status).toBe('void');
    expect(t.enrollment().status).toBe('ended');
  });
});
