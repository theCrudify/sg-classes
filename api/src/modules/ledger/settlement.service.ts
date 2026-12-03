import { NOTIFICATION_KIND } from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { Minutes } from '../../domain/Minutes.js';
import type { Clock } from '../../lib/clock.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { IClassSettler } from '../invoices/invoice.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { ExhaustedRow, ISettlementRepository, IssuedTopUp } from './settlement.repository.js';
import type { NotificationService } from '../notifications/notification.service.js';
import { outbox } from '../notifications/notifier.js';

export interface SettlementRepos {
  settlement: ISettlementRepository;
  enrollments: IEnrollmentRepository;
}

export interface SettlementResult {
  skipped: boolean;
  lessonsSettled: number;
  debits: number;
  exhausted: number;
  topUps: IssuedTopUp[];
  ended: number;
  expiredHolds: number;
}

export interface ISettlementHook {
  /** Called inside the settlement transaction with the top-ups it issued (notifications use it). */
  onTopUps(topUps: IssuedTopUp[], repos: SettlementRepos): Promise<void>;
}

// Lessons settled per run; a backlog drains over the next runs.
const BATCH = 200;

/**
 * settleEndedLessons (B5.3). Idempotent: it runs at the start of every request that reads
 * balances, before a payment posts, and on the scheduled /internal/settle tidy-up.
 */
export class SettlementService implements IClassSettler {
  hook: ISettlementHook | undefined;
  notifier: NotificationService | undefined;

  constructor(
    private readonly uow: IUnitOfWork<SettlementRepos>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Before a payment: wait for any running settlement, then settle this class. */
  async settleClass(classId: string): Promise<void> {
    await this.run({ classId, wait: true });
  }

  /** Reads settle first; if another settlement holds the lock, that run settles for us. */
  settleDue(): Promise<SettlementResult> {
    return this.run({ wait: false });
  }

  async run(opts: { classId?: string; wait: boolean }): Promise<SettlementResult> {
    const now = this.clock.now();
    const [holdDays, threshold] = await Promise.all([
      this.settings.int('exhausted_hold_days'),
      this.settings.int('low_balance_minutes'),
    ]);
    const holdUntil = new Date(now.getTime() + holdDays * 86_400_000);

    const outcome = await this.uow.run(async (repos) => {
      const { settlement, enrollments } = repos;
      const exhausted: ExhaustedRow[] = [];
      const result: SettlementResult = {
        skipped: false,
        lessonsSettled: 0,
        debits: 0,
        exhausted: 0,
        topUps: [],
        ended: 0,
        expiredHolds: 0,
      };
      if (opts.wait) await settlement.lock();
      else if (!(await settlement.tryLock())) return { ...result, skipped: true };

      for (const lesson of await settlement.dueLessons(now, opts.classId, BATCH)) {
        result.debits += await settlement.debitLesson(
          lesson,
          Minutes.between(lesson.starts_at, lesson.ends_at).value,
        );
        // Exhaust after each lesson, so a student at 0 is not debited by the next one.
        exhausted.push(...(await settlement.exhaustEmpty(holdUntil)));
        await settlement.markSettled(lesson.id, now);
        result.lessonsSettled++;
      }
      exhausted.push(...(await settlement.exhaustEmpty(holdUntil)));
      result.exhausted = exhausted.length;
      result.topUps = await settlement.issueTopUps(threshold, holdUntil);
      for (const x of exhausted) {
        await this.notifier?.queue(outbox(repos), NOTIFICATION_KIND.hours_exhausted, [x.student_id], {
          className: x.class_name,
        });
      }
      await this.notifier?.invoiceIssued(
        outbox(repos),
        result.topUps.map((t) => t.id),
        true,
      );
      result.ended = await settlement.endExpiredExhausted(now);
      result.expiredHolds = await enrollments.expireUnpaidHolds(now);
      if (result.topUps.length > 0) await this.hook?.onTopUps(result.topUps, repos);
      return result;
    });
    if (outcome.topUps.length > 0 || outcome.exhausted > 0) this.notifier?.flush();
    return outcome;
  }
}
