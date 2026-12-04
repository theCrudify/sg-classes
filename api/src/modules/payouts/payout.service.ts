import { PAYOUT_STATUS, ROLE, NOTIFICATION_KIND } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { ConflictError, NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { toList, type List } from '../../core/http/listing.js';
import { WibMonth } from '../../domain/WibMonth.js';
import type { Clock } from '../../lib/clock.js';
import type { IAuditRepository } from '../audit/audit.repository.js';
import type { NotificationService } from '../notifications/notification.service.js';
import { outbox } from '../notifications/notifier.js';
import { rp } from '../notifications/format.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { IPayoutRepository } from './payout.repository.js';
import type { ListPayoutsDto, ListTutorPayoutsDto, PayoutDto } from './payout.dto.js';
import { toPayoutDto } from './payout.mapper.js';
import { renderPayslip } from './payout.slip.js';

export interface PayoutRepos {
  payouts: IPayoutRepository;
  audit: IAuditRepository;
}

/** I2: one payout per tutor per month, gross = approved earnings, net after withholding. */
export class PayoutService {
  notifier: NotificationService | undefined;

  constructor(
    private readonly uow: IUnitOfWork<PayoutRepos>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async list(monthKey?: string, tutorId?: string): Promise<PayoutDto[]> {
    const month = monthKey ? WibMonth.parse(monthKey).dateKey : undefined;
    return (await this.uow.read(({ payouts }) => payouts.list({ month, tutorId }))).map(toPayoutDto);
  }

  /** The admin's month table and the tutor's payment history: searched, sorted and paged in SQL. */
  search(
    q: ListPayoutsDto['query'] | ListTutorPayoutsDto['query'],
    tutorId?: string,
  ): Promise<List<PayoutDto>> {
    const month = q.month ? WibMonth.parse(q.month).dateKey : undefined;
    return this.uow.read(async ({ payouts }) =>
      toList(await payouts.search({ month, tutorId }, q), q, toPayoutDto),
    );
  }

  /** Every logbook of the month approved, else PAYOUT_MONTH_OPEN; generating twice adds nothing. */
  async generate(admin: AuthUser, monthKey: string): Promise<PayoutDto[]> {
    const month = WibMonth.parse(monthKey);
    // Read once and stored on each row, so a later settings change never alters this payout.
    const rateBp = await this.settings.int('tutor_withholding_rate_bp');
    await this.uow.run(async ({ payouts, audit }) => {
      const open = await payouts.openItems(month.dateKey);
      if (open > 0) {
        throw new ConflictError('PAYOUT_MONTH_OPEN', 'Every logbook of this month must be approved first.', {
          open,
        });
      }
      const created = await payouts.generate(month.dateKey, rateBp, admin.id);
      await audit.record({
        actorId: admin.id,
        action: 'payout.generate',
        entity: 'payout',
        after: { month: month.key, created, rateBp },
      });
    });
    return this.list(month.key);
  }

  async markPaid(admin: AuthUser, id: string, reference: string): Promise<PayoutDto> {
    await this.uow.run(async (repos) => {
      const payout = await repos.payouts.lock(id);
      if (!payout) throw new NotFoundError('Payout not found.');
      if (payout.status !== PAYOUT_STATUS.draft)
        throw new ConflictError('INVOICE_NOT_UNPAID', 'This payout is already paid.');
      await repos.payouts.markPaid(id, PAYOUT_STATUS.paid, admin.id, reference, this.clock.now());
      await repos.audit.record({
        actorId: admin.id,
        action: 'payout.mark_paid',
        entity: 'payout',
        entityId: id,
        after: { reference, net: payout.net },
      });
      await this.notifier?.queue(outbox(repos), NOTIFICATION_KIND.payout_paid, [payout.tutor_id], {
        month: WibMonth.fromDateKey(payout.month).key,
        amount: rp(payout.net),
      });
    });
    this.notifier?.flush();
    const row = await this.uow.read(({ payouts }) => payouts.find(id));
    return toPayoutDto(row!);
  }

  /** A tutor gets only their own slip; anyone else's is 404 (scenario 40). */
  async slip(user: AuthUser, id: string): Promise<{ filename: string; pdf: Buffer }> {
    const tutorId = user.role === ROLE.admin ? undefined : user.id;
    const { payout, lines } = await this.uow.read(async ({ payouts }) => {
      const payout = await payouts.find(id, { tutorId });
      if (!payout) throw new NotFoundError('Payout not found.');
      return { payout, lines: await payouts.lines(payout.tutor_id, payout.month) };
    });
    const month = WibMonth.fromDateKey(payout.month).key;
    return {
      filename: `payslip-${month}-${payout.tutor_name.replace(/\W+/g, '-').toLowerCase()}.pdf`,
      pdf: await renderPayslip(payout, lines, month),
    };
  }
}
