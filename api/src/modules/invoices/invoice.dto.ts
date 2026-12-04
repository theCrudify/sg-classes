import { z } from 'zod';
import { INVOICE_KIND, INVOICE_STATUS, PAYMENT_METHOD } from '../../core/codes.generated.js';
import { listQuery, listSchema } from '../../core/http/listing.js';
import { PageQuery, pageSchema } from '../../core/http/pagination.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

const iso = z.iso.datetime();
const IdParams = z.object({ id: z.uuid() }).strict();
const reason = z.string().trim().min(3).max(500);

/** What a student sees on their own invoices. */
export const StudentInvoice = z
  .object({
    id: z.uuid(),
    number: z.string(),
    classId: z.uuid(),
    className: z.string(),
    kind: z.enum(INVOICE_KIND),
    hours: z.number().int(),
    rate: z.number().int(),
    amount: z.number().int(),
    creditApplied: z.number().int(),
    amountDue: z.number().int(),
    status: z.enum(INVOICE_STATUS),
    issuedAt: iso,
    dueAt: iso,
    paidAt: iso.nullable(),
    claimedAt: iso.nullable(),
    claimRef: z.string().nullable(),
  })
  .meta({ id: 'StudentInvoice' });
export type StudentInvoiceDto = z.infer<typeof StudentInvoice>;
export const StudentInvoicePage = pageSchema(StudentInvoice, 'StudentInvoicePage');

export const AdminInvoice = StudentInvoice.extend({
  enrollmentId: z.uuid(),
  studentId: z.uuid(),
  studentName: z.string(),
  paymentMethod: z.enum(PAYMENT_METHOD).nullable(),
  paymentRef: z.string().nullable(),
  voidedAt: iso.nullable(),
  voidReason: z.string().nullable(),
}).meta({ id: 'AdminInvoice' });
export type AdminInvoiceDto = z.infer<typeof AdminInvoice>;
export const AdminInvoiceList = listSchema(AdminInvoice, 'AdminInvoiceList');

export const ListStudentInvoicesRequest = { query: PageQuery.strict() };
export type ListStudentInvoicesDto = RequestDto<typeof ListStudentInvoicesRequest>;

export const ADMIN_INVOICE_SORTS = ['number', 'student', 'amount', 'dueAt', 'status', 'createdAt'] as const;
export const ListAdminInvoicesRequest = {
  query: listQuery(ADMIN_INVOICE_SORTS, { sort: 'createdAt', dir: 'desc' })
    .extend({
      status: z.enum(INVOICE_STATUS).optional(),
      claimed: z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    })
    .strict(),
};
export type ListAdminInvoicesDto = RequestDto<typeof ListAdminInvoicesRequest>;

export const ClaimRequest = {
  params: IdParams,
  body: z
    .object({ reference: z.string().trim().min(3).max(100) })
    .strict()
    .meta({ id: 'ClaimBody' }),
};
export type ClaimDto = RequestDto<typeof ClaimRequest>;

export const MarkPaidRequest = {
  params: IdParams,
  body: z
    .object({ method: z.enum(PAYMENT_METHOD), reference: z.string().trim().min(1).max(100) })
    .strict()
    .meta({ id: 'MarkPaidBody' }),
};
export type MarkPaidDto = RequestDto<typeof MarkPaidRequest>;

export const ReasonRequest = {
  params: IdParams,
  body: z.object({ reason }).strict().meta({ id: 'ReasonBody' }),
};
export type ReasonDto = RequestDto<typeof ReasonRequest>;

export const CreditBalance = z.object({ balance: z.number().int() }).meta({ id: 'CreditBalance' });
