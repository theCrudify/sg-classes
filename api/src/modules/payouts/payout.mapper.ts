import { WibMonth } from '../../domain/WibMonth.js';
import type { PayoutRow } from './payout.repository.js';
import type { PayoutDto } from './payout.dto.js';

export function toPayoutDto(r: PayoutRow): PayoutDto {
  return {
    id: r.id,
    tutorId: r.tutor_id,
    tutorName: r.tutor_name,
    month: WibMonth.fromDateKey(r.month).key,
    gross: Number(r.gross),
    withholdingRateBp: r.withholding_rate_bp,
    withholding: Number(r.withholding),
    net: Number(r.net),
    lessons: r.lessons,
    minutes: r.minutes,
    status: r.status,
    paidAt: r.paid_at?.toISOString() ?? null,
    paymentRef: r.payment_ref,
  };
}
