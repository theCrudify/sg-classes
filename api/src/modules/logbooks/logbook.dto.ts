import { z } from 'zod';
import { LOGBOOK_STATUS, REVIEW_ACTION } from '../../core/codes.generated.js';
import { PageQuery, pageSchema } from '../../core/http/pagination.js';
import type { RequestDto } from '../../core/middlewares/validate.js';
import { Lesson } from '../lessons/lesson.dto.js';
import { AttendanceMark } from '../attendance/attendance.dto.js';

const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM.');
const text = z.string().trim().min(1).max(4000);

export const Entry = z
  .object({
    id: z.uuid(),
    lessonId: z.uuid(),
    authorName: z.string(),
    topic: z.string(),
    activities: z.string(),
    observation: z.string(),
    recommendation: z.string(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'LogbookEntry' });
export type EntryDto = z.infer<typeof Entry>;

export const Review = z
  .object({
    id: z.uuid(),
    adminName: z.string(),
    action: z.enum(REVIEW_ACTION),
    note: z.string().nullable(),
    entryNotes: z.record(z.string(), z.string()),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'LogbookReview' });
export type ReviewDto = z.infer<typeof Review>;

export const LogbookSummary = z
  .object({
    id: z.uuid(),
    classId: z.uuid(),
    className: z.string(),
    tutorName: z.string(),
    month: z.string(),
    status: z.enum(LOGBOOK_STATUS),
    submittedAt: z.iso.datetime().nullable(),
    approvedAt: z.iso.datetime().nullable(),
    entryCount: z.number().int(),
    lessonCount: z.number().int(),
  })
  .meta({ id: 'LogbookSummary' });
export type LogbookSummaryDto = z.infer<typeof LogbookSummary>;
export const LogbookPage = pageSchema(LogbookSummary, 'LogbookPage');

/** Admin review: every lesson with its entry. */
export const LogbookDetail = LogbookSummary.extend({
  lessons: z.array(z.object({ lesson: Lesson, entry: Entry.nullable() })),
  reviews: z.array(Review),
}).meta({ id: 'LogbookDetail' });
export type LogbookDetailDto = z.infer<typeof LogbookDetail>;

/** Tutor month view: lessons with entry status, review notes and why Submit is locked. */
export const TutorLogbook = z
  .object({
    id: z.uuid().nullable(),
    classId: z.uuid(),
    className: z.string(),
    month: z.string(),
    status: z.enum(LOGBOOK_STATUS),
    canEdit: z.boolean(),
    isClassTutor: z.boolean(),
    submit: z.object({
      allowed: z.boolean(),
      monthEnded: z.boolean(),
      missing: z.array(z.object({ lessonId: z.uuid(), startsAt: z.iso.datetime(), ended: z.boolean() })),
    }),
    lessons: z.array(
      z.object({ lesson: Lesson, entry: Entry.nullable(), attendance: z.array(AttendanceMark) }),
    ),
    reviews: z.array(Review),
  })
  .meta({ id: 'TutorLogbook' });
export type TutorLogbookDto = z.infer<typeof TutorLogbook>;

/** Students read approved logbooks only (A3.5). */
export const StudentLogbook = z
  .object({
    id: z.uuid(),
    classId: z.uuid(),
    className: z.string(),
    month: z.string(),
    approvedAt: z.iso.datetime().nullable(),
    entries: z.array(Entry.extend({ lessonStartsAt: z.iso.datetime(), lessonEndsAt: z.iso.datetime() })),
  })
  .meta({ id: 'StudentLogbook' });
export type StudentLogbookDto = z.infer<typeof StudentLogbook>;
export const StudentLogbookList = z
  .object({
    items: z.array(z.object({ id: z.uuid(), month: z.string(), approvedAt: z.iso.datetime().nullable() })),
  })
  .meta({ id: 'StudentLogbookList' });

export const TutorLogbookRequest = { params: z.object({ classId: z.uuid(), month: monthKey }).strict() };
export type TutorLogbookRequestDto = RequestDto<typeof TutorLogbookRequest>;

export const UpsertEntryRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({ topic: text, activities: text, observation: text, recommendation: text })
    .strict()
    .meta({ id: 'EntryBody' }),
};
export type UpsertEntryDto = RequestDto<typeof UpsertEntryRequest>;

export const LogbookIdRequest = { params: z.object({ id: z.uuid() }).strict() };
export type LogbookIdDto = RequestDto<typeof LogbookIdRequest>;

export const ListLogbooksRequest = {
  query: PageQuery.extend({ status: z.enum(LOGBOOK_STATUS).optional() }).strict(),
};
export type ListLogbooksDto = RequestDto<typeof ListLogbooksRequest>;

export const RequestChangesRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({
      note: z.string().trim().min(3).max(2000),
      entryNotes: z.record(z.uuid(), z.string().trim().min(1).max(1000)).default({}),
    })
    .strict()
    .meta({ id: 'RequestChangesBody' }),
};
export type RequestChangesDto = RequestDto<typeof RequestChangesRequest>;

export const StudentClassLogbooksRequest = { params: z.object({ classId: z.uuid() }).strict() };
export type StudentClassLogbooksDto = RequestDto<typeof StudentClassLogbooksRequest>;
