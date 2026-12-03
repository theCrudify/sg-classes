import type { EnrollmentRow } from './enrollment.repository.js';
import type { EnrollmentDto } from './enrollment.dto.js';

export function toEnrollmentDto(r: EnrollmentRow): EnrollmentDto {
  return {
    id: r.id,
    classId: r.class_id,
    status: r.status,
    seatHeldUntil: r.seat_held_until?.toISOString() ?? null,
    activatedAt: r.activated_at?.toISOString() ?? null,
  };
}
