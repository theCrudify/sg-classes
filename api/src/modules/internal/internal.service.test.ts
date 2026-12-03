import { describe, expect, it } from 'vitest';
import type { SettlementService } from '../ledger/settlement.service.js';
import { InternalService } from './internal.service.js';

describe('InternalService', () => {
  it('runs one settlement and reports counts', async () => {
    const settlement = {
      run: async () => ({
        skipped: false,
        lessonsSettled: 2,
        debits: 4,
        exhausted: 0,
        topUps: [{ id: 'i', enrollment_id: 'e', student_id: 's' }],
        ended: 0,
        expiredHolds: 1,
      }),
    } as unknown as SettlementService;
    expect(await new InternalService(settlement).settle()).toMatchObject({
      lessonsSettled: 2,
      topUps: 1,
      expiredHolds: 1,
    });
  });
});
