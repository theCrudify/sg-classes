import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { Minutes } from '../../domain/Minutes.js';
import type { Clock } from '../../lib/clock.js';
import type { IEnrollmentRepository } from '../enrollments/enrollment.repository.js';
import type { IClassSettler } from '../invoices/invoice.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { ISettlementRepository, IssuedTopUp } from './settlement.repository.js';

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

    return this.uow.run(async (repos) => {
      const { settlement, enrollments } = repos;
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
        result.exhausted += await settlement.exhaustEmpty(holdUntil);
        await settlement.markSettled(lesson.id, now);
        result.lessonsSettled++;
      }
      result.exhausted += await settlement.exhaustEmpty(holdUntil);
      result.topUps = await settlement.issueTopUps(threshold, holdUntil);
      result.ended = await settlement.endExpiredExhausted(now);
      result.expiredHolds = await enrollments.expireUnpaidHolds(now);
      if (result.topUps.length > 0) await this.hook?.onTopUps(result.topUps, repos);
      return result;
    });
  }
}
