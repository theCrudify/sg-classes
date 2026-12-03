import { encodeLessonCursor } from './lesson.cursor.js';
import { Minutes } from '../../domain/Minutes.js';
import { WibMonth } from '../../domain/WibMonth.js';
import type { LessonRow } from './lesson.repository.js';
import type { LessonDto, StaffLessonDto } from './lesson.dto.js';

export function toLessonDto(r: LessonRow): LessonDto {
  return {
    id: r.id,
    classId: r.class_id,
    className: r.class_name,
    tutorId: r.tutor_id,
    tutorName: r.tutor_name,
    startsAt: r.starts_at.toISOString(),
    endsAt: r.ends_at.toISOString(),
    month: WibMonth.fromDateKey(r.month).key,
    durationMinutes: Minutes.between(r.starts_at, r.ends_at).value,
    status: r.status,
    statusReason: r.status_reason,
    hasEntry: r.has_entry,
  };
}

export function toStaffLessonDto(r: LessonRow): StaffLessonDto {
  return { ...toLessonDto(r), tutorRate: Number(r.tutor_rate_snapshot) };
}

export function toLessonPage<T>(rows: LessonRow[], limit: number, map: (r: LessonRow) => T) {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return { items: items.map(map), nextCursor: rows.length > limit && last ? encodeLessonCursor(last) : null };
}
