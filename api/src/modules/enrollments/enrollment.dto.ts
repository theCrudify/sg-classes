import { z } from 'zod';
import { ENROLLMENT_STATUS } from '../../core/codes.generated.js';
import type { RequestDto } from '../../core/middlewares/validate.js';
import { StudentInvoice } from '../invoices/invoice.dto.js';
import { Lesson } from '../lessons/lesson.dto.js';
import { Package } from '../packages/package.dto.js';

export const Enrollment = z
  .object({
    id: z.uuid(),
    classId: z.uuid(),
    status: z.enum(ENROLLMENT_STATUS),
    seatHeldUntil: z.iso.datetime().nullable(),
    activatedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'Enrollment' });
export type EnrollmentDto = z.infer<typeof Enrollment>;

export const EnrollResponse = z
  .object({ enrollment: Enrollment, invoice: StudentInvoice })
  .meta({ id: 'EnrollResponse' });
export type EnrollResponseDto = z.infer<typeof EnrollResponse>;

export const EnrollRequest = {
  body: z.object({ classId: z.uuid(), packageId: z.uuid().optional() }).strict().meta({ id: 'EnrollBody' }),
};

export const TopUpRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z.object({ packageId: z.uuid() }).strict().meta({ id: 'TopUpBody' }),
};
export type TopUpDto = RequestDto<typeof TopUpRequest>;
export type EnrollDto = RequestDto<typeof EnrollRequest>;

export const StudentClass = z
  .object({
    enrollmentId: z.uuid(),
    classId: z.uuid(),
    className: z.string(),
    description: z.string(),
    tutorName: z.string(),
    packageHours: z.number().int(),
    status: z.enum(ENROLLMENT_STATUS),
    balanceMinutes: z.number().int(),
    lowBalance: z.boolean(),
    nextLessonAt: z.iso.datetime().nullable(),
    seatHeldUntil: z.iso.datetime().nullable(),
    openInvoice: z
      .object({
        id: z.uuid(),
        number: z.string(),
        amount: z.number().int(),
        dueAt: z.iso.datetime(),
        kind: z.string(),
      })
      .nullable(),
    packages: z.array(Package),
  })
  .meta({ id: 'StudentClass' });
export type StudentClassDto = z.infer<typeof StudentClass>;
export const StudentClassList = z.object({ items: z.array(StudentClass) }).meta({ id: 'StudentClassList' });

export const StudentClassDetail = StudentClass.extend({
  lessons: z.array(Lesson.extend({ attended: z.boolean().nullable() })),
}).meta({
  id: 'StudentClassDetail',
});
export type StudentClassDetailDto = z.infer<typeof StudentClassDetail>;

export const StudentClassRequest = { params: z.object({ classId: z.uuid() }).strict() };
export type StudentClassRequestDto = RequestDto<typeof StudentClassRequest>;
