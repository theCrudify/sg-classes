import { z } from 'zod';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const AttendanceMark = z
  .object({
    enrollmentId: z.uuid(),
    studentName: z.string(),
    present: z.boolean().nullable(),
    note: z.string().nullable(),
  })
  .meta({ id: 'AttendanceMark' });
export type AttendanceMarkDto = z.infer<typeof AttendanceMark>;

export const LessonAttendance = z
  .object({
    lessonId: z.uuid(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    marks: z.array(AttendanceMark),
  })
  .meta({ id: 'LessonAttendance' });
export const AttendanceReport = z
  .object({ items: z.array(LessonAttendance) })
  .meta({ id: 'AttendanceReport' });

export const SaveAttendanceRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({
      records: z
        .array(
          z
            .object({
              enrollmentId: z.uuid(),
              present: z.boolean(),
              note: z.string().trim().max(300).optional(),
            })
            .strict(),
        )
        .max(100),
    })
    .strict()
    .meta({ id: 'AttendanceBody' }),
};
export type SaveAttendanceDto = RequestDto<typeof SaveAttendanceRequest>;
export const ClassAttendanceRequest = { params: z.object({ id: z.uuid() }).strict() };
export type ClassAttendanceDto = RequestDto<typeof ClassAttendanceRequest>;
