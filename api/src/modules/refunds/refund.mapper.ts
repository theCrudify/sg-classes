import type { RefundRow } from './refund.repository.js';
import type { RefundDto } from './refund.dto.js';

export function toRefundDto(r: RefundRow): RefundDto {
  return {
    id: r.id,
    number: r.number,
    enrollmentId: r.enrollment_id,
    studentName: r.student_name,
    className: r.class_name,
    minutes: r.minutes,
    rate: Number(r.rate_snapshot),
    amount: Number(r.amount),
    reason: r.reason,
    status: r.status,
    createdAt: r.created_at.toISOString(),
    paidAt: r.paid_at?.toISOString() ?? null,
    paymentRef: r.payment_ref,
  };
}
