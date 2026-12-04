import { z } from 'zod';
import { CLASS_STATUS, ENROLLMENT_STATUS } from '../../core/codes.generated.js';
import { PageQuery, pageSchema } from '../../core/http/pagination.js';
import { listQuery, listSchema } from '../../core/http/listing.js';
import type { RequestDto } from '../../core/middlewares/validate.js';
import { Package } from '../packages/package.dto.js';

const rupiah = z.number().int().positive().max(100_000_000);
export const IdParams = z.object({ id: z.uuid() }).strict();

export const AdminClass = z
  .object({
    id: z.uuid(),
    name: z.string(),
    description: z.string(),
    tutorId: z.uuid(),
    tutorName: z.string(),
    capacity: z.number().int(),
    packageHours: z.number().int(),
    status: z.enum(CLASS_STATUS),
    studentRate: z.number().int(),
    tutorRate: z.number().int(),
    packagePrice: z.number().int(),
    seatsTaken: z.number().int(),
    seatsLeft: z.number().int(),
    breakEvenSeats: z.number().int(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'AdminClass' });
export type AdminClassDto = z.infer<typeof AdminClass>;
export const AdminClassList = listSchema(AdminClass, 'AdminClassList');

export const ClassStudent = z
  .object({
    enrollmentId: z.uuid(),
    studentId: z.uuid(),
    fullName: z.string(),
    email: z.string(),
    status: z.enum(ENROLLMENT_STATUS),
    activatedAt: z.iso.datetime().nullable(),
    balanceMinutes: z.number().int(),
  })
  .meta({ id: 'ClassStudent' });
export type ClassStudentDto = z.infer<typeof ClassStudent>;
export const ClassStudentList = listSchema(ClassStudent, 'ClassStudentList');
export const CLASS_STUDENT_SORTS = ['name', 'status', 'balance', 'activatedAt'] as const;
export const ClassStudentsRequest = {
  params: IdParams,
  query: listQuery(CLASS_STUDENT_SORTS, { sort: 'name', dir: 'asc' }).strict(),
};
export type ClassStudentsRequestDto = RequestDto<typeof ClassStudentsRequest>;

/** D6: public fields only. No tutor rate, roster or schedule. */
export const CatalogClass = z
  .object({
    id: z.uuid(),
    name: z.string(),
    description: z.string(),
    tutorName: z.string(),
    packageHours: z.number().int(),
    packagePrice: z.number().int(),
    seatsLeft: z.number().int(),
    packages: z.array(Package),
  })
  .meta({ id: 'CatalogClass' });
export type CatalogClassDto = z.infer<typeof CatalogClass>;
export const CatalogPage = pageSchema(CatalogClass, 'CatalogPage');

export const Tutor = z.object({ id: z.uuid(), fullName: z.string() }).meta({ id: 'Tutor' });
export const TutorList = z.object({ items: z.array(Tutor) }).meta({ id: 'TutorList' });

export const ListClassesRequest = { query: PageQuery.strict() };
export const ADMIN_CLASS_SORTS = [
  'name',
  'tutor',
  'seats',
  'studentRate',
  'tutorRate',
  'status',
  'createdAt',
] as const;
export const AdminClassListRequest = {
  query: listQuery(ADMIN_CLASS_SORTS, { sort: 'createdAt', dir: 'desc' }).strict(),
};
export type AdminClassListDto = RequestDto<typeof AdminClassListRequest>;
export type ListClassesDto = RequestDto<typeof ListClassesRequest>;

export const CreateClassRequest = {
  body: z
    .object({
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(2000).default(''),
      tutorId: z.uuid(),
      capacity: z.number().int().min(1).max(100),
      packageHours: z.number().int().min(1).max(200).optional(),
      studentRate: rupiah,
      tutorRate: rupiah,
      confirmUnprofitable: z.boolean().default(false),
    })
    .strict()
    .meta({ id: 'CreateClassBody' }),
};
export type CreateClassDto = RequestDto<typeof CreateClassRequest>;

const ClassPatch = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    tutorId: z.uuid().optional(),
    capacity: z.number().int().min(1).max(100).optional(),
    packageHours: z.number().int().min(1).max(200).optional(),
    studentRate: rupiah.optional(),
    tutorRate: rupiah.optional(),
    status: z.enum(CLASS_STATUS).optional(),
    confirmUnprofitable: z.boolean().default(false),
  })
  .strict()
  .meta({ id: 'ClassPatchBody' });
export type ClassPatchDto = z.infer<typeof ClassPatch>;
export const UpdateClassRequest = { params: IdParams, body: ClassPatch };
export type UpdateClassDto = RequestDto<typeof UpdateClassRequest>;
export const GetClassRequest = { params: IdParams };
export type GetClassDto = RequestDto<typeof GetClassRequest>;

export const Blocker = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()),
});
export const ChangeImpact = z
  .object({
    changes: z.record(z.string(), z.object({ from: z.unknown(), to: z.unknown() })),
    issuedInvoicesUnchanged: z.number().int(),
    futureLessonsRepriced: z.number().int(),
    futureLessonsReassigned: z.number().int(),
    seatsTaken: z.number().int(),
    economics: z.object({
      revenuePerHourWhenFull: z.number().int(),
      tutorCostPerHour: z.number().int(),
      breakEvenSeats: z.number().int(),
      unprofitableWhenFull: z.boolean(),
    }),
    blockers: z.array(Blocker),
  })
  .meta({ id: 'ClassChangeImpact' });
export type ChangeImpactDto = z.infer<typeof ChangeImpact>;

/** Tutors see their own rate, roster names and hours left: never the student rate or revenue (A6). */
export const TutorClass = z
  .object({
    id: z.uuid(),
    name: z.string(),
    description: z.string(),
    capacity: z.number().int(),
    packageHours: z.number().int(),
    status: z.enum(CLASS_STATUS),
    tutorRate: z.number().int(),
    seatsTaken: z.number().int(),
  })
  .meta({ id: 'TutorClass' });
export type TutorClassDto = z.infer<typeof TutorClass>;
export const TutorClassPage = pageSchema(TutorClass, 'TutorClassPage');
export const TutorClassDetail = TutorClass.extend({
  /** Minutes of lessons scheduled (or ended, not yet deducted) that will still use students' hours. */
  unsettledMinutes: z.number().int(),
  roster: z.array(
    z.object({
      fullName: z.string(),
      status: z.enum(ENROLLMENT_STATUS),
      balanceMinutes: z.number().int(),
      /** Hours left once the scheduled lessons are deducted; negative = scheduled past what is paid. */
      afterScheduledMinutes: z.number().int(),
    }),
  ),
}).meta({
  id: 'TutorClassDetail',
});
export type TutorClassDetailDto = z.infer<typeof TutorClassDetail>;
export const TutorClassRequest = { params: z.object({ classId: z.uuid() }).strict() };
export type TutorClassRequestDto = RequestDto<typeof TutorClassRequest>;
