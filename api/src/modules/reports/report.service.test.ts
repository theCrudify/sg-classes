import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { fakeSettings } from '../../../tests/fakes/settings.js';
import type { SettlementService } from '../ledger/settlement.service.js';
import type { IReportRepository, ProfitRow } from './report.repository.js';
import { ReportService } from './report.service.js';

const row: ProfitRow = {
  class_id: 'math',
  class_name: 'Math',
  status: 'active',
  capacity: 2,
  seats_taken: 2,
  student_rate: 150000n,
  tutor_rate: 100000n,
  revenue: 3600000n,
  tutor_cost: 150000n,
  tutor_cost_accrued: 0n,
  consumed_minutes: 180,
  consumed_value: 450000n,
  overhead: 0n,
};

const query = { sort: 'createdAt', dir: 'desc', page: 1, limit: 10 } as const;

describe('ReportService', () => {
  it('scenario 30 arithmetic: margin and earned margin', async () => {
    const reports = { profitability: async () => [row] } as unknown as IReportRepository;
    const settlement = { settleDue: async () => undefined } as unknown as SettlementService;
    const result = await new ReportService(
      new FakeUnitOfWork({ reports }),
      fakeSettings(),
      settlement,
    ).profitability(query);
    expect(result.items[0]).toMatchObject({ margin: 3450000, earnedMargin: 300000, consumedHours: 3 });
    expect(result.totals.margin).toBe(3450000);
  });

  it('keeps the brief margin on approved earnings and accrues taught lessons in the earned margin', async () => {
    // Paid Rp3.6M; 15 h used (Rp2.25M); Rp600k approved and one 90-minute lesson awaiting approval.
    const taught = {
      ...row,
      tutor_cost: 600000n,
      tutor_cost_accrued: 150000n,
      consumed_minutes: 900,
      consumed_value: 2250000n,
    };
    const reports = { profitability: async () => [taught] } as unknown as IReportRepository;
    const settlement = { settleDue: async () => undefined } as unknown as SettlementService;
    const result = await new ReportService(
      new FakeUnitOfWork({ reports }),
      fakeSettings(),
      settlement,
    ).profitability(query);
    expect(result.items[0]).toMatchObject({
      tutorCostAccrued: 150000,
      margin: 3000000, // brief: paid − approved earnings
      earnedMargin: 1500000, // accrual: taught value − all tutor pay for it
      marginAfterOverhead: 1500000,
    });
    expect(result.totals).toMatchObject({
      tutorCost: 600000,
      tutorCostAccrued: 150000,
      earnedMargin: 1500000,
    });
  });

  it('pages and searches the per-class table while totals and the dashboard stay over every class', async () => {
    const classes = [
      { ...row, class_id: 'c3', class_name: 'Science', revenue: 100n, consumed_value: 300n },
      { ...row, class_id: 'c2', class_name: 'Math B' },
      { ...row, class_id: 'c1', class_name: 'Math A' },
    ];
    const reports = {
      profitability: async () => classes,
      counts: async () => ({ unpaid_count: 0, unpaid_total: 0n, claims_to_verify: 0, logbooks_awaiting: 0 }),
      lowBalances: async () => [],
    } as unknown as IReportRepository;
    const settlement = { settleDue: async () => undefined } as unknown as SettlementService;
    const service = new ReportService(new FakeUnitOfWork({ reports }), fakeSettings(), settlement);

    const newest = await service.profitability({ ...query, limit: 2 });
    expect(newest.items.map((c) => c.classId)).toEqual(['c3', 'c2']);
    expect(newest).toMatchObject({ total: 3, page: 1, limit: 2 });

    const math = await service.profitability({ ...query, q: 'math', sort: 'className', dir: 'asc' });
    expect(math.items.map((c) => c.className)).toEqual(['Math A', 'Math B']);
    expect(math.total).toBe(2);
    expect(math.totals.revenue).toBe(3600000 * 2 + 100);

    const dash = await service.dashboard();
    // Science taught more than was paid: it adds nothing to prepaid.
    expect(dash.totals).toEqual({
      revenue: 7200100,
      earnedMargin: 300000 * 2 + 300 - 150000,
      prepaid: 3150000 * 2,
    });
  });
});
