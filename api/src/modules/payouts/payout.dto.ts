import { z } from 'zod';
import { PAYOUT_STATUS } from '../../core/codes.generated.js';
import { listQuery, listSchema } from '../../core/http/listing.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM.');

export const Payout = z
  .object({
    id: z.uuid(),
    tutorId: z.uuid(),
    tutorName: z.string(),
    month: z.string(),
    gross: z.number().int(),
    withholdingRateBp: z.number().int(),
    withholding: z.number().int(),
    net: z.number().int(),
    lessons: z.number().int(),
    minutes: z.number().int(),
    status: z.enum(PAYOUT_STATUS),
    paidAt: z.iso.datetime().nullable(),
    paymentRef: z.string().nullable(),
  })
  .meta({ id: 'Payout' });
export type PayoutDto = z.infer<typeof Payout>;
export const PayoutList = z.object({ items: z.array(Payout) }).meta({ id: 'PayoutList' });

export const PayoutListPage = listSchema(Payout, 'PayoutListPage');

export const PAYOUT_SORTS = ['month', 'tutor', 'lessons', 'gross', 'withholding', 'net', 'status'] as const;
export const TUTOR_PAYOUT_SORTS = ['month', 'lessons', 'gross', 'withholding', 'net', 'status'] as const;
export const ListPayoutsRequest = {
  query: listQuery(PAYOUT_SORTS, { sort: 'tutor', dir: 'asc' })
    .extend({ month: monthKey.optional() })
    .strict(),
};
export type ListPayoutsDto = RequestDto<typeof ListPayoutsRequest>;
export const ListTutorPayoutsRequest = {
  query: listQuery(TUTOR_PAYOUT_SORTS, { sort: 'month', dir: 'desc' })
    .extend({ month: monthKey.optional() })
    .strict(),
};
export type ListTutorPayoutsDto = RequestDto<typeof ListTutorPayoutsRequest>;
export const GeneratePayoutsRequest = {
  body: z.object({ month: monthKey }).strict().meta({ id: 'GeneratePayoutsBody' }),
};
export type GeneratePayoutsDto = RequestDto<typeof GeneratePayoutsRequest>;
export const PayoutIdRequest = { params: z.object({ id: z.uuid() }).strict() };
export type PayoutIdDto = RequestDto<typeof PayoutIdRequest>;
export const MarkPayoutPaidRequest = {
  params: z.object({ id: z.uuid() }).strict(),
  body: z
    .object({ reference: z.string().trim().min(1).max(100) })
    .strict()
    .meta({ id: 'MarkPayoutPaidBody' }),
};
export type MarkPayoutPaidDto = RequestDto<typeof MarkPayoutPaidRequest>;
