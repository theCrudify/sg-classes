import { z } from 'zod';
import { wibLocalToIso } from '@/lib/format/time';

const local = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'required');

/** datetime-local values are read as WIB and sent with +07:00 (C3). */
export const ScheduleSchema = z
  .object({ classId: z.uuid('required'), startsAt: local, endsAt: local })
  .refine((v) => v.endsAt > v.startsAt, { message: 'endBeforeStart', path: ['endsAt'] })
  .transform((v) => ({
    classId: v.classId,
    startsAt: wibLocalToIso(v.startsAt),
    endsAt: wibLocalToIso(v.endsAt),
  }));

/** Move a lesson: times in WIB, optionally a substitute tutor (admin only). */
export const ChangeSchema = z
  .object({ id: z.uuid('invalid'), startsAt: local, endsAt: local, tutorId: z.string().optional() })
  .refine((v) => v.endsAt > v.startsAt, { message: 'endBeforeStart', path: ['endsAt'] })
  .transform((v) => ({
    id: v.id,
    startsAt: wibLocalToIso(v.startsAt),
    endsAt: wibLocalToIso(v.endsAt),
    tutorId: v.tutorId || undefined,
  }));

export const LessonReasonSchema = z.object({
  id: z.uuid('invalid'),
  reason: z.string().trim().min(3, 'tooShort').max(500, 'invalid'),
});
