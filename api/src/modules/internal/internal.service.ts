import type { SettlementService } from '../ledger/settlement.service.js';
import type { SettleResponseDto } from './internal.dto.js';
import type { NotificationService } from '../notifications/notification.service.js';

/** The scheduled run only tidies statuses; reads settle on their own, so nothing depends on it. */
export class InternalService {
  constructor(
    private readonly settlement: SettlementService,
    private readonly notifications?: NotificationService,
  ) {}

  async settle(): Promise<SettleResponseDto> {
    const r = await this.settlement.run({ wait: true });
    const reminders = (await this.notifications?.queueReminders()) ?? 0;
    const sent = await this.notifications?.dispatch();
    return {
      ...r,
      topUps: r.topUps.length,
      reminders,
      notificationsSent: sent?.sent ?? 0,
      notificationsFailed: sent?.failed ?? 0,
    };
  }
}
