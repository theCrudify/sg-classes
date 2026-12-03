import { z } from 'zod';
import { ENROLLMENT_STATUS, LEDGER_KIND } from '../../core/codes.generated.js';
import { PageQuery, pageSchema } from '../../core/http/pagination.js';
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
export const StudentSummaryPage = pageSchema(StudentSummary, 'StudentSummaryPage');

export const StudentDetail = StudentSummary.extend({
  ledger: z.array(LedgerEntry.extend({ className: z.string(), enrollmentId: z.uuid() })),
}).meta({ id: 'StudentDetail' });
export type StudentDetailDto = z.infer<typeof StudentDetail>;

export const ListStudentsRequest = { query: PageQuery.strict() };
export type ListStudentsDto = RequestDto<typeof ListStudentsRequest>;
export const StudentIdRequest = { params: z.object({ id: z.uuid() }).strict() };
export type StudentIdDto = RequestDto<typeof StudentIdRequest>;
export const ClassLedgerRequest = {
  params: z.object({ classId: z.uuid() }).strict(),
  query: PageQuery.strict(),
};
export type ClassLedgerDto = RequestDto<typeof ClassLedgerRequest>;
