import { EarningsCalculator } from '../../domain/EarningsCalculator.js';
import { Minutes } from '../../domain/Minutes.js';
import type { EarningLineRow, StatementRow, TutorReportRow } from './earnings.repository.js';
import type { EarningsPreviewDto, StatementLineDto } from './earnings.dto.js';

export function toEarningLine(r: EarningLineRow): EarningsPreviewDto['lines'][number] {
  const minutes = Minutes.between(r.starts_at, r.ends_at).value;
  return {
    lessonId: r.lesson_id,
    startsAt: r.starts_at.toISOString(),
    endsAt: r.ends_at.toISOString(),
    minutes,
    rate: Number(r.rate),
    amount: EarningsCalculator.forLesson(r.rate, minutes),
    tutorId: r.tutor_id,
    tutorName: r.tutor_name,
  };
}

export function toStatementLine(r: StatementRow, now: Date): StatementLineDto {
  const minutes = Minutes.between(r.starts_at, r.ends_at).value;
  const status =
    r.earned !== null
      ? 'approved'
      : r.ends_at.getTime() > now.getTime()
        ? 'upcoming'
        : r.has_entry
          ? 'awaiting_approval'
          : 'awaiting_entry';
  return {
    lessonId: r.lesson_id,
    className: r.class_name,
    startsAt: r.starts_at.toISOString(),
    endsAt: r.ends_at.toISOString(),
    minutes,
    rate: Number(r.rate),
    amount: r.earned !== null ? Number(r.earned) : EarningsCalculator.forLesson(r.rate, minutes),
    status,
  };
}

export function toTutorReportRow(r: TutorReportRow) {
  return {
    tutorId: r.tutor_id,
    tutorName: r.tutor_name,
    lessons: r.lessons,
    minutes: r.minutes,
    amount: Number(r.amount),
  };
}
