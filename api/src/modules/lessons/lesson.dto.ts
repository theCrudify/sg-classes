import { z } from 'zod';
import { LESSON_STATUS } from '../../core/codes.generated.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

const instant = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

/** Lessons page by start time, so a schedule reads in order. */
export const LessonQuery = z
  .object({
    from: instant.optional(),
    to: instant.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    cursor: z.string().max(200).optional(),
  })
  .strict();

export const Lesson = z
  .object({
    id: z.uuid(),
    classId: z.uuid(),
    className: z.string(),
    tutorId: z.uuid(),
    tutorName: z.string(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    month: z.string(),
    durationMinutes: z.number().int(),
    status: z.enum(LESSON_STATUS),
    statusReason: z.string().nullable(),
    hasEntry: z.boolean(),
  })
  .meta({ id: 'Lesson' });
export type LessonDto = z.infer<typeof Lesson>;

/** What tutors and admins see: plus the tutor rate snapshot. Students get Lesson only. */
export const StaffLesson = Lesson.extend({ tutorRate: z.number().int() }).meta({ id: 'StaffLesson' });
export type StaffLessonDto = z.infer<typeof StaffLesson>;

export const LessonPage = z
  .object({ items: z.array(Lesson), nextCursor: z.string().nullable() })
  .meta({ id: 'LessonPage' });
export const StaffLessonPage = z
  .object({ items: z.array(StaffLesson), nextCursor: z.string().nullable() })
  .meta({ id: 'StaffLessonPage' });

export const ListTutorLessonsRequest = { query: LessonQuery };
export type ListTutorLessonsDto = RequestDto<typeof ListTutorLessonsRequest>;

export const ListAdminLessonsRequest = {
  query: LessonQuery.extend({ classId: z.uuid().optional() }).strict(),
};
export type ListAdminLessonsDto = RequestDto<typeof ListAdminLessonsRequest>;

const times = z
  .object({ startsAt: instant, endsAt: instant })
  .strict()
  .refine((t) => t.endsAt > t.startsAt, {
    message: 'The end time must be after the start time.',
    path: ['endsAt'],
  });

export const ScheduleLessonRequest = {
  params: z.object({ classId: z.uuid() }).strict(),
  body: times.meta({ id: 'LessonTimesBody' }),
};
export type ScheduleLessonDto = RequestDto<typeof ScheduleLessonRequest>;

export const RescheduleRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z.object({ startsAt: instant, endsAt: instant }).strict().meta({ id: 'RescheduleBody' }),
};
export type RescheduleDto = RequestDto<typeof RescheduleRequest>;

export const AdminLessonChangeRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({ startsAt: instant.optional(), endsAt: instant.optional(), tutorId: z.uuid().optional() })
    .strict()
    .refine((b) => Object.keys(b).length > 0, { message: 'Nothing to change.' })
    .meta({ id: 'AdminLessonChangeBody' }),
};
export type AdminLessonChangeDto = RequestDto<typeof AdminLessonChangeRequest>;

export const LessonReasonRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({ reason: z.string().trim().min(3).max(500) })
    .strict()
    .meta({ id: 'LessonReasonBody' }),
};
export type LessonReasonDto = RequestDto<typeof LessonReasonRequest>;
