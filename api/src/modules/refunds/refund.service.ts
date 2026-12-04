import {
  ENROLLMENT_STATUS,
  LEDGER_KIND,
  REFUND_STATUS,
  NOTIFICATION_KIND,
} from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ConflictError, NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { toList, type List } from '../../core/http/listing.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import { Money } from '../../domain/Money.js';
import type { Clock } from '../../lib/clock.js';
import type { NotificationService } from '../notifications/notification.service.js';
import { outbox } from '../notifications/notifier.js';
import { rp } from '../notifications/format.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { ILedgerRepository } from '../ledger/ledger.repository.js';
import type { ICreditRepository } from '../ledger/credit.repository.js';
import type { IRefundRepository } from './refund.repository.js';
import type { ListAdminRefundsDto, RefundDto } from './refund.dto.js';
import { toRefundDto } from './refund.mapper.js';

export interface RefundRepos {
  refunds: IRefundRepository;
  enrollments: IEnrollmentRepository;
  ledger: ILedgerRepository;
  credits?: ICreditRepository;
  audit: IAuditRepository;
}

/** Hook for the notification outbox (phase 15); runs inside the refund transaction. */
export interface IRefundHook {
  onRefund(refund: RefundDto, studentId: string, repos: RefundRepos): Promise<void>;
}

export class RefundService {
  hook: IRefundHook | undefined;
  notifier: NotificationService | undefined;

  constructor(
    private readonly uow: IUnitOfWork<RefundRepos>,
    private readonly clock: Clock,
  ) {}

  adminList(q: ListAdminRefundsDto['query']): Promise<List<RefundDto>> {
    return this.uow.read(async ({ refunds }) => toList(await refunds.search(q), q, toRefundDto));
  }

  list(q: { limit: number; cursor?: string }, studentId?: string): Promise<Page<RefundDto>> {
    return this.uow.read(async ({ refunds }) =>
      toPage(await refunds.list({ studentId }, decodeCursor(q.cursor), q.limit + 1), q.limit, toRefundDto),
    );
  }

  /**
   * I1 (B5 improvements 1): refund unused minutes at the latest paid package's rate, as a
   * credit note, with the ledger reversal in the same transaction. Balance 0 ends the enrollment.
   */
  async refund(
    admin: AuthUser,
    enrollmentId: string,
    minutes: number,
    reason: string,
    asCredit = false,
  ): Promise<RefundDto> {
    const now = this.clock.now();
    const id = await this.uow.run(async (repos) => {
      const { refunds, enrollments, ledger, audit } = repos;
      const enrollment = await enrollments.lock(enrollmentId);
      if (!enrollment) throw new NotFoundError('Enrollment not found.');
      const balance = await ledger.balance(enrollmentId);
      const paid = await refunds.latestPaid(enrollmentId);
      if (minutes > balance || !paid) {
        throw new ConflictError(
          'REFUND_EXCEEDS_BALANCE',
          'You cannot refund more hours than the student has left.',
          {
            balanceMinutes: balance,
          },
        );
      }
      const amount = Money.of(paid.rate_snapshot).perMinutes(minutes);
      const refundId = await refunds.insert({
        enrollmentId,
        invoiceId: paid.invoice_id,
        minutes,
        rate: paid.rate_snapshot,
        amount: amount.toBigInt(),
        reason,
        createdBy: admin.id,
      });
      await ledger.insert({
        enrollmentId,
        kind: LEDGER_KIND.purchase_reversal,
        deltaMinutes: -minutes,
        rateSnapshot: paid.rate_snapshot,
        refundId,
        note: reason,
        createdBy: admin.id,
      });
      if (asCredit && repos.credits) {
        // Kept as account credit: applied automatically to the student's next invoice (I1).
        await repos.credits.insert({ studentId: enrollment.student_id, amount: amount.toBigInt(), refundId });
        await refunds.markPaid(refundId, REFUND_STATUS.paid, admin.id, 'ACCOUNT_CREDIT', now);
      }
      if (balance - minutes === 0) {
        await enrollments.update(enrollmentId, {
          status: ENROLLMENT_STATUS.ended,
          ended_at: now,
          seat_held_until: null,
        });
      }
      await audit.record({
        actorId: admin.id,
        action: 'refund.create',
        entity: 'refund',
        entityId: refundId,
        after: { minutes, amount: amount.rupiah },
        reason,
      });
      const dto = toRefundDto((await refunds.find(refundId))!);
      await this.hook?.onRefund(dto, enrollment.student_id, repos);
      await this.notifier?.queue(outbox(repos), NOTIFICATION_KIND.refund_issued, [enrollment.student_id], {
        number: dto.number,
        amount: rp(dto.amount),
        className: dto.className,
      });
      return refundId;
    });
    this.notifier?.flush();
    return toRefundDto((await this.uow.read(({ refunds }) => refunds.find(id)))!);
  }

  /** Simulated like payments: the admin records the transfer reference. */
  async markPaid(admin: AuthUser, id: string, reference: string): Promise<RefundDto> {
    await this.uow.run(async ({ refunds, audit }) => {
      const refund = await refunds.lock(id);
      if (!refund) throw new NotFoundError('Credit note not found.');
      if (refund.status !== REFUND_STATUS.pending)
        throw new ConflictError('INVOICE_NOT_UNPAID', 'This credit note is already paid out.');
      await refunds.markPaid(id, REFUND_STATUS.paid, admin.id, reference, this.clock.now());
      await audit.record({
        actorId: admin.id,
        action: 'refund.mark_paid',
        entity: 'refund',
        entityId: id,
        after: { reference },
      });
    });
    return toRefundDto((await this.uow.read(({ refunds }) => refunds.find(id)))!);
  }
}
