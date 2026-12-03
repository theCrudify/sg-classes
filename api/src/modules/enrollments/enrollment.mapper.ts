import type { EnrollmentRow, StudentClassRow } from './enrollment.repository.js';
import type { EnrollmentDto, StudentClassDto } from './enrollment.dto.js';

export function toEnrollmentDto(r: EnrollmentRow): EnrollmentDto {
  return {
    id: r.id,
    classId: r.class_id,
    status: r.status,
    seatHeldUntil: r.seat_held_until?.toISOString() ?? null,
    activatedAt: r.activated_at?.toISOString() ?? null,
  };
}

export function toStudentClassDto(
  r: StudentClassRow,
  lowBalanceMinutes: number,
): Omit<StudentClassDto, 'packages'> {
  return {
    enrollmentId: r.enrollment_id,
    classId: r.class_id,
    className: r.class_name,
    description: r.description,
    tutorName: r.tutor_name,
    packageHours: r.package_hours,
    status: r.status,
    balanceMinutes: r.balance_minutes,
    lowBalance: r.balance_minutes < lowBalanceMinutes,
    nextLessonAt: r.next_lesson_at?.toISOString() ?? null,
    seatHeldUntil: r.seat_held_until?.toISOString() ?? null,
    openInvoice: r.open_invoice
      ? {
          ...r.open_invoice,
          amount: Number(r.open_invoice.amount),
          dueAt: new Date(r.open_invoice.dueAt).toISOString(),
        }
      : null,
  };
}
