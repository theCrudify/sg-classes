import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { ADMIN, FakeAudit, fakeSettings } from '../../../tests/fakes/settings.js';
import type { IPayoutRepository } from './payout.repository.js';
import { PayoutService } from './payout.service.js';

function setup(open: number) {
  const generated: [Date, number][] = [];
  const payouts = {
    openItems: async () => open,
    generate: async (m: Date, bp: number) => (generated.push([m, bp]), 1),
    list: async () => [],
  } as unknown as IPayoutRepository;
  const clock = new FixedClock(new Date('2026-12-03T00:00Z'));
  return {
    generated,
    service: new PayoutService(
      new FakeUnitOfWork({ payouts, audit: new FakeAudit() }),
      fakeSettings({ tutor_withholding_rate_bp: 250 }, clock),
      clock,
    ),
  };
}

describe('PayoutService', () => {
  it('scenario 39: refuses while a logbook of the month is open', async () => {
    await expect(setup(1).service.generate(ADMIN, '2026-11')).rejects.toMatchObject({
      code: 'PAYOUT_MONTH_OPEN',
    });
  });

  it('reads the withholding rate once and stores it on the generated rows', async () => {
    const t = setup(0);
    await t.service.generate(ADMIN, '2026-11');
    expect(t.generated).toEqual([[new Date('2026-11-01T00:00:00Z'), 250]]);
  });
});
