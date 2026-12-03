import type { SettlementService } from '../ledger/settlement.service.js';
import type { SettleResponseDto } from './internal.dto.js';

/** The scheduled run only tidies statuses; reads settle on their own, so nothing depends on it. */
export class InternalService {
  constructor(private readonly settlement: SettlementService) {}

  async settle(): Promise<SettleResponseDto> {
    const r = await this.settlement.run({ wait: true });
    return { ...r, topUps: r.topUps.length };
  }
}
