import { z } from 'zod';
import { ENROLLMENT_STATUS, LEDGER_KIND } from '../../core/codes.generated.js';
import { listQuery, listSchema } from '../../core/http/listing.js';
import { pageSchema } from '../../core/http/pagination.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const LedgerEntry = z
  .object({
    id: z.uuid(),
    kind: z.enum(LEDGER_KIND),
    deltaMinutes: z.number().int(),
    note: z.string().nullable(),
    lessonId: z.uuid().nullable(),
    lessonStartsAt: z.iso.datetime().nullable(),
    invoiceNumber: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'LedgerEntry' });
export type LedgerEntryDto = z.infer<typeof LedgerEntry>;
export const LedgerPage = pageSchema(LedgerEntry, 'LedgerPage');
export const LedgerList = listSchema(LedgerEntry, 'LedgerList');
export const StudentLedgerEntry = LedgerEntry.extend({ className: z.string(), enrollmentId: z.uuid() }).meta({
  id: 'StudentLedgerEntry',
});
export type StudentLedgerEntryDto = z.infer<typeof StudentLedgerEntry>;
export const StudentLedgerList = listSchema(StudentLedgerEntry, 'StudentLedgerList');

export const StudentHours = z
  .object({
    enrollmentId: z.uuid(),
    classId: z.uuid(),
    className: z.string(),
    status: z.enum(ENROLLMENT_STATUS),
    balanceMinutes: z.number().int(),
  })
  .meta({ id: 'StudentHours' });

export const StudentSummary = z
  .object({ id: z.uuid(), fullName: z.string(), email: z.string(), enrollments: z.array(StudentHours) })
  .meta({ id: 'StudentSummary' });
export type StudentSummaryDto = z.infer<typeof StudentSummary>;
export const StudentSummaryList = listSchema(StudentSummary, 'StudentSummaryList');

export const AdjustmentRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({
      minutes: z
        .number()
        .int()
        .min(-24000)
        .max(24000)
        .refine((m) => m !== 0, 'Enter a non-zero number of minutes.'),
      reason: z.string().trim().min(3).max(500),
    })
    .strict()
    .meta({ id: 'AdjustmentBody' }),
};
export type AdjustmentDto = RequestDto<typeof AdjustmentRequest>;

export const STUDENT_SORTS = ['name', 'email', 'createdAt'] as const;
export const ListStudentsRequest = {
  query: listQuery(STUDENT_SORTS, { sort: 'createdAt', dir: 'desc' }).strict(),
};
export type ListStudentsDto = RequestDto<typeof ListStudentsRequest>;
export const StudentIdRequest = { params: z.object({ id: z.uuid() }).strict() };
export type StudentIdDto = RequestDto<typeof StudentIdRequest>;
// `when` is the lesson time for lesson rows, else the posting time, as the tables show it.
export const LEDGER_SORTS = ['createdAt', 'when', 'kind', 'change'] as const;
export const STUDENT_LEDGER_SORTS = [...LEDGER_SORTS, 'class'] as const;
export type StudentLedgerSort = (typeof STUDENT_LEDGER_SORTS)[number];
export const StudentLedgerRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  query: listQuery(STUDENT_LEDGER_SORTS, { sort: 'createdAt', dir: 'desc' }).strict(),
};
export type StudentLedgerDto = RequestDto<typeof StudentLedgerRequest>;
export const ClassLedgerRequest = {
  params: z.object({ classId: z.uuid() }).strict(),
  query: listQuery(LEDGER_SORTS, { sort: 'createdAt', dir: 'desc' }).strict(),
};
export type ClassLedgerDto = RequestDto<typeof ClassLedgerRequest>;
