import { z } from 'zod';
import { REFUND_STATUS } from '../../core/codes.generated.js';
import { listQuery, listSchema } from '../../core/http/listing.js';
import { PageQuery, pageSchema } from '../../core/http/pagination.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const Refund = z
  .object({
    id: z.uuid(),
    number: z.string(),
    enrollmentId: z.uuid(),
    studentName: z.string(),
    className: z.string(),
    minutes: z.number().int(),
    rate: z.number().int(),
    amount: z.number().int(),
    reason: z.string(),
    status: z.enum(REFUND_STATUS),
    createdAt: z.iso.datetime(),
    paidAt: z.iso.datetime().nullable(),
    paymentRef: z.string().nullable(),
  })
  .meta({ id: 'Refund' });
export type RefundDto = z.infer<typeof Refund>;
export const RefundPage = pageSchema(Refund, 'RefundPage');

export const AdminRefundList = listSchema(Refund, 'AdminRefundList');

export const ListRefundsRequest = { query: PageQuery.strict() };
export type ListRefundsDto = RequestDto<typeof ListRefundsRequest>;
export const ADMIN_REFUND_SORTS = ['number', 'student', 'hours', 'amount', 'status', 'createdAt'] as const;
export const ListAdminRefundsRequest = {
  query: listQuery(ADMIN_REFUND_SORTS, { sort: 'createdAt', dir: 'desc' }).strict(),
};
export type ListAdminRefundsDto = RequestDto<typeof ListAdminRefundsRequest>;
export const CreateRefundRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({
      minutes: z.number().int().min(15).max(24000),
      reason: z.string().trim().min(3).max(500),
      asCredit: z
        .boolean()
        .default(false)
        .describe('Keep as account credit for the next invoice instead of paying out'),
    })
    .strict()
    .meta({ id: 'CreateRefundBody' }),
};
export type CreateRefundDto = RequestDto<typeof CreateRefundRequest>;
export const MarkRefundPaidRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({ reference: z.string().trim().min(1).max(100) })
    .strict()
    .meta({ id: 'MarkRefundPaidBody' }),
};
export type MarkRefundPaidDto = RequestDto<typeof MarkRefundPaidRequest>;
