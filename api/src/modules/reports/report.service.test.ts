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
  consumed_minutes: 180,
  consumed_value: 450000n,
  overhead: 0n,
};

describe('ReportService', () => {
  it('scenario 30 arithmetic: margin and earned margin', async () => {
    const reports = { profitability: async () => [row] } as unknown as IReportRepository;
    const settlement = { settleDue: async () => undefined } as unknown as SettlementService;
    const result = await new ReportService(
      new FakeUnitOfWork({ reports }),
      fakeSettings(),
      settlement,
    ).profitability();
    expect(result.items[0]).toMatchObject({ margin: 3450000, earnedMargin: 300000, consumedHours: 3 });
    expect(result.totals.margin).toBe(3450000);
  });
});
