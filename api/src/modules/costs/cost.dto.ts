import { z } from 'zod';
import { COST_CATEGORY } from '../../core/codes.generated.js';
import type { RequestDto } from '../../core/middlewares/validate.js';
import { listQuery, listSchema } from '../../core/http/listing.js';

const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM.');

export const Cost = z
  .object({
    id: z.uuid(),
    classId: z.uuid().nullable(),
    className: z.string().nullable(),
    month: z.string(),
    category: z.enum(COST_CATEGORY),
    amount: z.number().int(),
    note: z.string().nullable(),
  })
  .meta({ id: 'Cost' });
export type CostDto = z.infer<typeof Cost>;
export const CostList = listSchema(Cost, 'CostList');

export const COST_SORTS = ['month', 'className', 'category', 'amount'] as const;
export const ListCostsRequest = {
  query: listQuery(COST_SORTS, { sort: 'month', dir: 'desc' })
    .extend({ month: monthKey.optional() })
    .strict(),
};
export type ListCostsDto = RequestDto<typeof ListCostsRequest>;
export const CreateCostRequest = {
  body: z
    .object({
      classId: z.uuid().nullable().default(null),
      month: monthKey,
      category: z.enum(COST_CATEGORY),
      amount: z.number().int().positive().max(10_000_000_000),
      note: z.string().trim().max(300).nullable().default(null),
    })
    .strict()
    .meta({ id: 'CreateCostBody' }),
};
export type CreateCostDto = RequestDto<typeof CreateCostRequest>;
export const CostIdRequest = { params: z.object({ id: z.uuid() }).strict() };
export type CostIdDto = RequestDto<typeof CostIdRequest>;
