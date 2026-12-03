import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { FakeAudit, fakeSettings, STUDENT } from '../../../tests/fakes/settings.js';
import type { ClassRow, IClassRepository } from '../classes/class.repository.js';
import type { IInvoiceRepository, InvoiceRow, NewInvoice } from '../invoices/invoice.repository.js';
import type { EnrollmentRow, IEnrollmentRepository } from './enrollment.repository.js';
import { EnrollmentService } from './enrollment.service.js';

const now = new Date('2026-12-03T03:00:00Z');
const cls: ClassRow = {
  id: 'math',
  name: 'Math',
  description: '',
  tutor_id: 'ayu',
  tutor_name: 'Ayu',
  capacity: 2,
  package_hours: 12,
  status: 'active',
  accepts_enrollment: true,
  student_rate: 150000n,
  tutor_rate: 100000n,
  seats_taken: 0,
  created_at: now,
  updated_at: now,
};

function setup(opts: { taken?: number; live?: boolean; accepts?: boolean } = {}) {
  const created: EnrollmentRow[] = [];
  const invoices: NewInvoice[] = [];
  const classes = {
    lock: async () => ({ ...cls, accepts_enrollment: opts.accepts ?? true }),
    seatsTaken: async () => opts.taken ?? 0,
  } as unknown as IClassRepository;
  const enrollments = {
    expireUnpaidHolds: async () => 0,
    findLive: async () => (opts.live ? ({ id: 'e0' } as EnrollmentRow) : null),
    insertPending: async (classId: string, studentId: string, held: Date) => {
      const row = {
        id: 'e1',
        class_id: classId,
        student_id: studentId,
        status: 'pending',
        activated_at: null,
        seat_held_until: held,
        ended_at: null,
        created_at: now,
      } as EnrollmentRow;
      created.push(row);
      return row;
    },
  } as unknown as IEnrollmentRepository;
  const invoiceRepo = {
    insert: async (i: NewInvoice) => {
      invoices.push(i);
      return {
        id: 'i1',
        number: 'INV-2026-00001',
        class_name: 'Math',
        kind: i.kind,
        hours: i.hours,
        rate_snapshot: i.rate,
        amount: i.rate * BigInt(i.hours),
        credit_applied: 0n,
        amount_due: i.rate * BigInt(i.hours),
        status: 'unpaid',
        issued_at: now,
        due_at: i.dueAt,
        paid_at: null,
        claimed_at: null,
        claim_ref: null,
        class_id: i.classId,
      } as InvoiceRow;
    },
  } as unknown as IInvoiceRepository;
  const audit = new FakeAudit();
  const clock = new FixedClock(now);
  const service = new EnrollmentService(
    new FakeUnitOfWork({
      classes,
      enrollments,
      invoices: invoiceRepo,
      lessons: {} as never,
      packages: {
        listForClass: async () => [
          { id: 'p12', class_id: 'math', hours: 12, is_active: true },
          { id: 'p24', class_id: 'math', hours: 24, is_active: true },
        ],
      } as never,
      attendance: {} as never,
      audit,
    }),
    fakeSettings({}, clock),
    clock,
  );
  return { service, created, invoices, audit };
}

describe('EnrollmentService.enroll', () => {
  it('holds the seat for invoice_hold_hours and invoices package hours at the student rate', async () => {
    const { service, invoices, audit } = setup();
    const res = await service.enroll(STUDENT, 'math');
    expect(res.enrollment.seatHeldUntil).toBe('2026-12-05T03:00:00.000Z');
    expect(invoices[0]).toMatchObject({ kind: 'initial', hours: 12, rate: 150000n });
    expect(res.invoice.amount).toBe(1800000);
    expect(audit.entries[0]?.action).toBe('enrollment.create');
  });

  it('refuses a duplicate, a full class and a closed class', async () => {
    await expect(setup({ live: true }).service.enroll(STUDENT, 'math')).rejects.toMatchObject({
      code: 'DUPLICATE_ENROLLMENT',
    });
    await expect(setup({ taken: 2 }).service.enroll(STUDENT, 'math')).rejects.toMatchObject({
      code: 'CAPACITY_FULL',
    });
    await expect(setup({ accepts: false }).service.enroll(STUDENT, 'math')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
