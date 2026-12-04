import { WibMonth } from '../../domain/WibMonth.js';
import type { EntryRow, LogbookRow, ReviewRow, TutorLogbookListRow } from './logbook.repository.js';
import type { EntryDto, LogbookSummaryDto, ReviewDto, TutorLogbookRowDto } from './logbook.dto.js';

export function toEntryDto(r: EntryRow): EntryDto {
  return {
    id: r.id,
    lessonId: r.lesson_id,
    authorName: r.author_name,
    topic: r.topic,
    activities: r.activities,
    observation: r.observation,
    recommendation: r.recommendation,
    updatedAt: r.updated_at.toISOString(),
  };
}

export function toReviewDto(r: ReviewRow): ReviewDto {
  return {
    id: r.id,
    adminName: r.admin_name,
    action: r.action,
    note: r.note,
    entryNotes: r.entry_notes,
    createdAt: r.created_at.toISOString(),
  };
}

export function toLogbookSummaryDto(r: LogbookRow): LogbookSummaryDto {
  return {
    id: r.id,
    classId: r.class_id,
    className: r.class_name,
    tutorName: r.tutor_name,
    month: WibMonth.fromDateKey(r.month).key,
    status: r.status,
    submittedAt: r.submitted_at?.toISOString() ?? null,
    approvedAt: r.approved_at?.toISOString() ?? null,
    entryCount: r.entry_count,
    lessonCount: r.lesson_count,
  };
}

export function toTutorLogbookRowDto(r: TutorLogbookListRow): TutorLogbookRowDto {
  return {
    classId: r.class_id,
    className: r.class_name,
    month: WibMonth.fromDateKey(r.month).key,
    status: r.status,
    lessons: r.lessons,
    written: r.written,
    missingEnded: r.missing_ended,
    canEdit: r.can_edit,
    canSubmit: r.can_submit,
    next: r.next,
  };
}
