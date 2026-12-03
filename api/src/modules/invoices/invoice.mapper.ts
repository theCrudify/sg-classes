import type { PaymentMethod } from '../../core/codes.generated.js';
import type { InvoiceRow } from './invoice.repository.js';
import type { AdminInvoiceDto, StudentInvoiceDto } from './invoice.dto.js';

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function toStudentInvoiceDto(r: InvoiceRow): StudentInvoiceDto {
  return {
    id: r.id,
    number: r.number,
    classId: r.class_id,
    className: r.class_name,
    kind: r.kind,
    hours: r.hours,
    rate: Number(r.rate_snapshot),
    amount: Number(r.amount),
    creditApplied: Number(r.credit_applied),
    amountDue: Number(r.amount_due ?? r.amount - r.credit_applied),
    status: r.status,
    issuedAt: r.issued_at.toISOString(),
    dueAt: r.due_at.toISOString(),
    paidAt: iso(r.paid_at),
    claimedAt: iso(r.claimed_at),
    claimRef: r.claim_ref,
  };
}

export function toAdminInvoiceDto(r: InvoiceRow): AdminInvoiceDto {
  return {
    ...toStudentInvoiceDto(r),
    enrollmentId: r.enrollment_id,
    studentId: r.student_id,
    studentName: r.student_name,
    paymentMethod: r.payment_method as PaymentMethod | null, // foreign key to payment_methods
    paymentRef: r.payment_ref,
    voidedAt: iso(r.voided_at),
    voidReason: r.void_reason,
  };
}
