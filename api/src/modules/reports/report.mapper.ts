import type { ClassStatus } from '../../core/codes.generated.js';
import type { ProfitRow } from './report.repository.js';
import type { ClassProfitDto } from './report.dto.js';

export function toClassProfitDto(r: ProfitRow): ClassProfitDto {
  const revenue = Number(r.revenue);
  const tutorCost = Number(r.tutor_cost);
  const tutorCostAccrued = Number(r.tutor_cost_accrued);
  const cost = tutorCost + tutorCostAccrued;
  const consumedValue = Number(r.consumed_value);
  const overhead = Number(r.overhead);
  return {
    classId: r.class_id,
    className: r.class_name,
    status: r.status as ClassStatus,
    capacity: r.capacity,
    seatsTaken: r.seats_taken,
    studentRate: Number(r.student_rate),
    tutorRate: Number(r.tutor_rate),
    revenue,
    tutorCost,
    tutorCostAccrued,
    margin: revenue - cost,
    consumedHours: r.consumed_minutes / 60,
    consumedValue,
    earnedMargin: consumedValue - cost,
    overhead,
    marginAfterOverhead: revenue - cost - overhead,
  };
}
