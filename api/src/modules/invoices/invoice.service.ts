import {
  ENROLLMENT_STATUS,
  INVOICE_KIND,
  LEDGER_KIND,
  type PaymentMethod,
} from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import { InvoiceStateMachine } from '../../domain/InvoiceStateMachine.js';
import { Minutes } from '../../domain/Minutes.js';
import type { Clock } from '../../lib/clock.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { ILedgerRepository } from '../ledger/ledger.repository.js';
import type { ICreditRepository } from '../ledger/credit.repository.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { IInvoiceRepository, InvoiceRow } from './invoice.repository.js';
import type {
  AdminInvoiceDto,
  ListAdminInvoicesDto,
  ListStudentInvoicesDto,
  StudentInvoiceDto,
} from './invoice.dto.js';
import { toAdminInvoiceDto, toStudentInvoiceDto } from './invoice.mapper.js';

export interface InvoiceRepos {
  invoices: IInvoiceRepository;
  enrollments: IEnrollmentRepository;
  ledger: ILedgerRepository;
  credits: ICreditRepository;
  audit: IAuditRepository;
}

/** Settles a class's ended lessons before a payment posts (D1); wired in when lessons exist. */
export interface IClassSettler {
  settleClass(classId: string): Promise<void>;
}

export class InvoiceService {
  constructor(
    private readonly uow: IUnitOfWork<InvoiceRepos>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly settler?: IClassSettler,
  ) {}

  /** Tidy expired seat holds before anyone reads invoice statuses (D3). */
  private expireHolds(): Promise<number> {
    return this.uow.run(({ enrollments }) => enrollments.expireUnpaidHolds(this.clock.now()));
  }

  async listForStudent(
    student: AuthUser,
    q: ListStudentInvoicesDto['query'],
  ): Promise<Page<StudentInvoiceDto>> {
    await this.expireHolds();
    return this.uow.read(async ({ invoices }) =>
      toPage(
        await invoices.list({ studentId: student.id }, decodeCursor(q.cursor), q.limit + 1),
        q.limit,
        toStudentInvoiceDto,
      ),
    );
  }

  async listForAdmin(q: ListAdminInvoicesDto['query']): Promise<Page<AdminInvoiceDto>> {
    await this.expireHolds();
    return this.uow.read(async ({ invoices }) =>
      toPage(
        await invoices.list({ status: q.status, claimed: q.claimed }, decodeCursor(q.cursor), q.limit + 1),
        q.limit,
        toAdminInvoiceDto,
      ),
    );
  }

  creditBalance(student: AuthUser): Promise<number> {
    return this.uow.read(({ credits }) => credits.balance(student.id));
  }

  /** "I've paid": puts the invoice in the admin's verification queue; never changes status (D5). */
  async claim(student: AuthUser, id: string, reference: string): Promise<StudentInvoiceDto> {
    return this.uow.run(async ({ invoices, audit }) => {
      const invoice = await invoices.find(id, { studentId: student.id });
      if (!invoice) throw new NotFoundError('Invoice not found.');
      InvoiceStateMachine.next(invoice.status, 'claim');
      const claimedAt = this.clock.now();
      await invoices.update(id, { claimed_at: claimedAt, claim_ref: reference });
      await audit.record({
        actorId: student.id,
        action: 'invoice.claim',
        entity: 'invoice',
        entityId: id,
        after: { reference },
      });
      return toStudentInvoiceDto({ ...invoice, claimed_at: claimedAt, claim_ref: reference });
    });
  }

  /** B5.2: only an admin marks an invoice paid; credit, activation and audit in one transaction. */
  async markPaid(
    admin: AuthUser,
    id: string,
    method: PaymentMethod,
    reference: string,
  ): Promise<AdminInvoiceDto> {
    const classId = await this.uow.read(async ({ invoices }) => (await invoices.find(id))?.class_id);
    if (!classId) throw new NotFoundError('Invoice not found.');
    // D1: post the class's ended lessons first, so a new package never pays for lessons
    // held while the student had no hours.
    await this.settler?.settleClass(classId);

    const now = this.clock.now();
    await this.uow.run(async ({ invoices, enrollments, ledger, audit }) => {
      const invoice = await requireInvoice(await invoices.lock(id));
      const status = InvoiceStateMachine.next(invoice.status, 'pay');
      if (!(await invoices.isMethodEnabled(method))) {
        throw new ValidationError('This payment method is not available.', {
          fieldErrors: { 'body.method': ['Not available.'] },
        });
      }
      const enrollment = await enrollments.lock(invoice.enrollment_id);
      if (!enrollment) throw new NotFoundError('Enrollment not found.');

      await invoices.update(id, {
        status,
        paid_at: now,
        paid_by: admin.id,
        payment_method: method,
        payment_ref: reference,
      });
      await ledger.insert({
        enrollmentId: invoice.enrollment_id,
        kind: LEDGER_KIND.purchase,
        deltaMinutes: Minutes.fromHours(invoice.hours).value,
        rateSnapshot: invoice.rate_snapshot,
        invoiceId: id,
        posting: (await ledger.postings(id, LEDGER_KIND.purchase)) + 1,
        note: invoice.number,
        createdBy: admin.id,
      });
      // If the seat hold had expired, the capacity trigger re-checks the seat on this update.
      await enrollments.update(enrollment.id, {
        status: ENROLLMENT_STATUS.active,
        activated_at: enrollment.activated_at ?? now,
        seat_held_until: null,
        ended_at: null,
      });
      await audit.record({
        actorId: admin.id,
        action: 'invoice.mark_paid',
        entity: 'invoice',
        entityId: id,
        before: { status: invoice.status },
        after: { status, method, reference, amount: invoice.amount },
      });
    });
    return this.adminView(id);
  }

  /** D5: undo a payment only while none of that package was used. */
  async revertPayment(admin: AuthUser, id: string, reason: string): Promise<AdminInvoiceDto> {
    const now = this.clock.now();
    const holdHours = await this.settings.int('invoice_hold_hours');
    const heldUntil = new Date(now.getTime() + holdHours * 3_600_000);

    await this.uow.run(async ({ invoices, enrollments, ledger, audit }) => {
      const invoice = await requireInvoice(await invoices.lock(id));
      const status = InvoiceStateMachine.next(invoice.status, 'revert');
      const enrollment = await enrollments.lock(invoice.enrollment_id);
      if (!enrollment) throw new NotFoundError('Enrollment not found.');

      const minutes = Minutes.fromHours(invoice.hours).value;
      const balance = await ledger.balance(enrollment.id);
      if (balance < minutes) {
        throw new ConflictError(
          'PAYMENT_ALREADY_CONSUMED',
          'Some of these hours were already used. Issue a refund instead.',
          {
            balanceMinutes: balance,
            invoiceMinutes: minutes,
          },
        );
      }
      await ledger.insert({
        enrollmentId: enrollment.id,
        kind: LEDGER_KIND.purchase_reversal,
        deltaMinutes: -minutes,
        rateSnapshot: invoice.rate_snapshot,
        invoiceId: id,
        posting: await ledger.postings(id, LEDGER_KIND.purchase),
        note: reason,
        createdBy: admin.id,
      });
      await invoices.update(id, {
        status,
        due_at: heldUntil,
        paid_at: null,
        paid_by: null,
        payment_method: null,
        payment_ref: null,
        claimed_at: null,
        claim_ref: null,
      });
      // No paid hours left: back to pending with a fresh seat hold; the seat stays counted.
      if ((await invoices.countPaid(enrollment.id, id)) === 0) {
        await enrollments.update(enrollment.id, {
          status: ENROLLMENT_STATUS.pending,
          seat_held_until: heldUntil,
        });
      }
      await audit.record({
        actorId: admin.id,
        action: 'invoice.revert_payment',
        entity: 'invoice',
        entityId: id,
        before: { status: invoice.status, paymentRef: invoice.payment_ref },
        after: { status, dueAt: heldUntil },
        reason,
      });
    });
    return this.adminView(id);
  }

  async void(admin: AuthUser, id: string, reason: string): Promise<AdminInvoiceDto> {
    const now = this.clock.now();
    await this.uow.run(async ({ invoices, enrollments, credits, audit }) => {
      const invoice = await requireInvoice(await invoices.lock(id));
      const status = InvoiceStateMachine.next(invoice.status, 'void');
      await invoices.update(id, { status, voided_at: now, void_reason: reason });
      // Credit applied to a voided invoice goes back to the student's account.
      if (invoice.credit_applied > 0n) {
        await credits.insert({
          studentId: invoice.student_id,
          amount: invoice.credit_applied,
          invoiceId: id,
        });
      }
      // Voiding the initial invoice of an unpaid enrollment releases the seat.
      const enrollment = await enrollments.lock(invoice.enrollment_id);
      if (invoice.kind === INVOICE_KIND.initial && enrollment?.status === ENROLLMENT_STATUS.pending) {
        await enrollments.update(enrollment.id, {
          status: ENROLLMENT_STATUS.ended,
          ended_at: now,
          seat_held_until: null,
        });
      }
      await audit.record({
        actorId: admin.id,
        action: 'invoice.void',
        entity: 'invoice',
        entityId: id,
        before: { status: invoice.status },
        after: { status },
        reason,
      });
    });
    return this.adminView(id);
  }

  private async adminView(id: string): Promise<AdminInvoiceDto> {
    return toAdminInvoiceDto(await requireInvoice(await this.uow.read(({ invoices }) => invoices.find(id))));
  }
}

async function requireInvoice(row: InvoiceRow | null): Promise<InvoiceRow> {
  if (!row) throw new NotFoundError('Invoice not found.');
  return row;
}
