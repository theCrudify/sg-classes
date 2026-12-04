import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { SettlementService } from '../ledger/settlement.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { IReportRepository } from './report.repository.js';
import type {
  ClassProfitDto,
  DashboardDto,
  ForecastDto,
  ProfitabilityDto,
  ProfitabilityListDto,
  TrendsDto,
} from './report.dto.js';
import { listInMemory } from '../../core/http/listing.js';
import { WibMonth } from '../../domain/WibMonth.js';
import type { Clock } from '../../lib/clock.js';
import { toClassProfitDto } from './report.mapper.js';

export class ReportService {
  constructor(
    private readonly uow: IUnitOfWork<{ reports: IReportRepository }>,
    private readonly settings: SettingsService,
    private readonly settlement: SettlementService,
    private readonly clock?: Clock,
  ) {}

  private now(): Date {
    return this.clock?.now() ?? new Date();
  }

  /** I3: next month from what is already scheduled, plus cash expected from open invoices. */
  async forecast(): Promise<ForecastDto> {
    const month = WibMonth.of(this.now()).next();
    return this.uow.read(async ({ reports }) => {
      const [rows, open] = await Promise.all([reports.forecast(month.dateKey), reports.openInvoicesTotal()]);
      const items = rows.map((r) => ({
        classId: r.class_id,
        className: r.class_name,
        lessons: r.lessons,
        minutes: r.minutes,
        tutorCost: Number(r.tutor_cost),
        revenue: Number(r.revenue),
      }));
      const tutorCost = items.reduce((s, i) => s + i.tutorCost, 0);
      const revenue = items.reduce((s, i) => s + i.revenue, 0);
      return {
        month: month.key,
        tutorCost,
        revenue,
        margin: revenue - tutorCost,
        cashExpected: Number(open),
        items,
      };
    });
  }

  /** I3: the last trend_months months, per class and in total. */
  async trends(): Promise<TrendsDto> {
    const n = await this.settings.int('trend_months');
    const last = WibMonth.of(this.now());
    let first = last;
    for (let i = 1; i < n; i++) first = first.previous();
    const rows = await this.uow.read(({ reports }) => reports.trends(first.dateKey, last.dateKey));
    const point = (month: string, revenue: number, tutorCost: number, overhead: number) => ({
      month,
      revenue,
      tutorCost,
      overhead,
      margin: revenue - tutorCost - overhead,
    });
    const byMonth = new Map<string, { revenue: number; tutorCost: number; overhead: number }>();
    const byClass = new Map<
      string,
      { classId: string; className: string; months: ReturnType<typeof point>[] }
    >();
    for (const r of rows) {
      const key = WibMonth.fromDateKey(r.month).key;
      const t = byMonth.get(key) ?? { revenue: 0, tutorCost: 0, overhead: 0 };
      t.revenue += Number(r.revenue);
      t.tutorCost += Number(r.tutor_cost);
      t.overhead += Number(r.overhead);
      byMonth.set(key, t);
      const c = byClass.get(r.class_id) ?? { classId: r.class_id, className: r.class_name, months: [] };
      c.months.push(point(key, Number(r.revenue), Number(r.tutor_cost), Number(r.overhead)));
      byClass.set(r.class_id, c);
    }
    return {
      months: [...byMonth].map(([m, t]) => point(m, t.revenue, t.tutorCost, t.overhead)),
      byClass: [...byClass.values()],
    };
  }

  /** Every class's money view, in the repository's order (newest class first). */
  private async classProfits(): Promise<ClassProfitDto[]> {
    await this.settlement.settleDue();
    return (await this.uow.read(({ reports }) => reports.profitability())).map(toClassProfitDto);
  }

  /** I3: margin (paid − what tutors earn, taught lessons included), beside the earned margin. */
  async profitability(query: ProfitabilityListDto['query']): Promise<ProfitabilityDto> {
    const items = await this.classProfits();
    const rank = new Map(items.map((c, i) => [c.classId, i]));
    const sum = (
      k:
        | 'revenue'
        | 'tutorCost'
        | 'tutorCostAccrued'
        | 'margin'
        | 'earnedMargin'
        | 'overhead'
        | 'marginAfterOverhead',
    ) => items.reduce((s, i) => s + i[k], 0);
    return {
      ...listInMemory(items, query, {
        text: (c) => [c.className],
        sort: {
          className: (c) => c.className,
          revenue: (c) => c.revenue,
          tutorCost: (c) => c.tutorCost + c.tutorCostAccrued,
          margin: (c) => c.margin,
          earnedMargin: (c) => c.earnedMargin,
          prepaid: prepaid,
          overhead: (c) => c.overhead,
          marginAfterOverhead: (c) => c.marginAfterOverhead,
          // Rows arrive newest first, so a lower rank is a later created_at.
          createdAt: (c) => -rank.get(c.classId)!,
        },
      }),
      totals: {
        revenue: sum('revenue'),
        tutorCost: sum('tutorCost'),
        tutorCostAccrued: sum('tutorCostAccrued'),
        margin: sum('margin'),
        earnedMargin: sum('earnedMargin'),
        overhead: sum('overhead'),
        marginAfterOverhead: sum('marginAfterOverhead'),
      },
    };
  }

  /** The admin's queues and KPIs; each widget is one grouped query. */
  async dashboard(): Promise<DashboardDto> {
    const classes = await this.classProfits();
    const threshold = await this.settings.int('low_balance_minutes');
    return this.uow.read(async ({ reports }) => {
      const [counts, low] = await Promise.all([reports.counts(), reports.lowBalances(threshold, 10)]);
      return {
        unpaidInvoices: { count: counts.unpaid_count, total: Number(counts.unpaid_total) },
        claimsToVerify: counts.claims_to_verify,
        logbooksAwaitingReview: counts.logbooks_awaiting,
        lowBalance: low.map((l) => ({
          studentId: l.student_id,
          studentName: l.student_name,
          classId: l.class_id,
          className: l.class_name,
          balanceMinutes: l.balance_minutes,
        })),
        totals: {
          revenue: classes.reduce((s, c) => s + c.revenue, 0),
          earnedMargin: classes.reduce((s, c) => s + c.earnedMargin, 0),
          prepaid: classes.reduce((s, c) => s + prepaid(c), 0),
        },
      };
    });
  }
}

/** Paid for but not taught yet; a class that taught more than was paid owes nothing back. */
const prepaid = (c: ClassProfitDto) => Math.max(0, c.revenue - c.consumedValue);
