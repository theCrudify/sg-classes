import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import type { SettlementService } from '../ledger/settlement.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { IReportRepository } from './report.repository.js';
import type { DashboardDto, ProfitabilityDto } from './report.dto.js';
import { toClassProfitDto } from './report.mapper.js';

export class ReportService {
  constructor(
    private readonly uow: IUnitOfWork<{ reports: IReportRepository }>,
    private readonly settings: SettingsService,
    private readonly settlement: SettlementService,
  ) {}

  /** I3: margin as the brief defines it, beside the earned margin. */
  async profitability(): Promise<ProfitabilityDto> {
    await this.settlement.settleDue();
    const items = (await this.uow.read(({ reports }) => reports.profitability())).map(toClassProfitDto);
    const sum = (k: 'revenue' | 'tutorCost' | 'margin' | 'earnedMargin') =>
      items.reduce((s, i) => s + i[k], 0);
    return {
      items,
      totals: {
        revenue: sum('revenue'),
        tutorCost: sum('tutorCost'),
        margin: sum('margin'),
        earnedMargin: sum('earnedMargin'),
      },
    };
  }

  /** The admin's queues and KPIs; each widget is one grouped query. */
  async dashboard(): Promise<DashboardDto> {
    await this.settlement.settleDue();
    const threshold = await this.settings.int('low_balance_minutes');
    return this.uow.read(async ({ reports }) => {
      const [counts, low, classes] = await Promise.all([
        reports.counts(),
        reports.lowBalances(threshold, 10),
        reports.profitability(),
      ]);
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
        classes: classes.map(toClassProfitDto),
      };
    });
  }
}
