import type { EnrollmentStatus } from '../../core/codes.generated.js';
import type { LedgerRow, StudentSummaryRow } from './ledger.repository.js';
import type { LedgerEntryDto, StudentSummaryDto } from './ledger.dto.js';

export function toLedgerEntryDto(r: LedgerRow): LedgerEntryDto {
  return {
    id: r.id,
    kind: r.kind,
    deltaMinutes: r.delta_minutes,
    note: r.note,
    lessonId: r.lesson_id,
    lessonStartsAt: r.lesson_starts_at?.toISOString() ?? null,
    invoiceNumber: r.invoice_number,
    createdAt: r.created_at.toISOString(),
  };
}

export function toStudentSummaryDto(r: StudentSummaryRow): StudentSummaryDto {
  return {
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    enrollments: r.enrollments.map((e) => ({
      ...e,
      status: e.status as EnrollmentStatus,
      balanceMinutes: Number(e.balanceMinutes),
    })),
  };
}
