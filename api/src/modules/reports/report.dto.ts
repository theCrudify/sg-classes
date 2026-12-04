import { z } from 'zod';
import { CLASS_STATUS } from '../../core/codes.generated.js';
import { listQuery } from '../../core/http/listing.js';
import type { RequestDto } from '../../core/middlewares/validate.js';

export const ClassProfit = z
  .object({
    classId: z.uuid(),
    className: z.string(),
    status: z.enum(CLASS_STATUS),
    capacity: z.number().int(),
    seatsTaken: z.number().int(),
    studentRate: z.number().int(),
    tutorRate: z.number().int(),
    revenue: z.number().int().describe('Paid invoices minus credit notes'),
    tutorCost: z.number().int().describe('Approved tutor earnings'),
    tutorCostAccrued: z
      .number()
      .int()
      .describe('Lessons taught but not yet approved, at their snapshot tutor rate'),
    margin: z
      .number()
      .int()
      .describe('revenue − (tutorCost + tutorCostAccrued): what students paid minus what tutors earn'),
    consumedHours: z.number(),
    consumedValue: z.number().int().describe('Hours debited × package rate'),
    earnedMargin: z.number().int().describe('consumedValue − (tutorCost + tutorCostAccrued)'),
    overhead: z.number().int().describe('Direct costs plus shared costs allocated by hours taught'),
    marginAfterOverhead: z.number().int().describe('earnedMargin − overhead'),
  })
  .meta({ id: 'ClassProfit' });
export type ClassProfitDto = z.infer<typeof ClassProfit>;

export const PROFIT_SORTS = [
  'className',
  'revenue',
  'tutorCost',
  'margin',
  'earnedMargin',
  'prepaid',
  'overhead',
  'marginAfterOverhead',
  'createdAt',
] as const;
export const ProfitabilityRequest = {
  query: listQuery(PROFIT_SORTS, { sort: 'createdAt', dir: 'desc' }).strict(),
};
export type ProfitabilityListDto = RequestDto<typeof ProfitabilityRequest>;

/** One page of classes; `totals` stay over every class, whatever the search. */
export const Profitability = z
  .object({
    items: z.array(ClassProfit),
    total: z.number().int(),
    page: z.number().int(),
    limit: z.number().int(),
    totals: z.object({
      revenue: z.number().int(),
      tutorCost: z.number().int(),
      tutorCostAccrued: z.number().int(),
      margin: z.number().int(),
      earnedMargin: z.number().int(),
      overhead: z.number().int(),
      marginAfterOverhead: z.number().int(),
    }),
  })
  .meta({ id: 'Profitability' });
export type ProfitabilityDto = z.infer<typeof Profitability>;

export const Dashboard = z
  .object({
    unpaidInvoices: z.object({ count: z.number().int(), total: z.number().int() }),
    claimsToVerify: z.number().int(),
    logbooksAwaitingReview: z.number().int(),
    lowBalance: z.array(
      z.object({
        studentId: z.uuid(),
        studentName: z.string(),
        classId: z.uuid(),
        className: z.string(),
        balanceMinutes: z.number().int(),
      }),
    ),
    totals: z
      .object({
        revenue: z.number().int(),
        earnedMargin: z.number().int(),
        prepaid: z.number().int().describe('Paid but not yet taught: Σ max(0, revenue − consumedValue)'),
      })
      .describe('Over every class; the per-class table is GET /admin/reports/profitability'),
  })
  .meta({ id: 'Dashboard' });
export type DashboardDto = z.infer<typeof Dashboard>;

export const Forecast = z
  .object({
    month: z.string(),
    tutorCost: z.number().int(),
    revenue: z.number().int(),
    margin: z.number().int(),
    cashExpected: z.number().int().describe('Open invoices'),
    items: z.array(
      z.object({
        classId: z.uuid(),
        className: z.string(),
        lessons: z.number().int(),
        minutes: z.number().int(),
        tutorCost: z.number().int(),
        revenue: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'Forecast' });
export type ForecastDto = z.infer<typeof Forecast>;

const TrendPoint = z.object({
  month: z.string(),
  revenue: z.number().int(),
  tutorCost: z.number().int(),
  overhead: z.number().int(),
  margin: z.number().int(),
});
export const Trends = z
  .object({
    months: z.array(TrendPoint),
    byClass: z.array(z.object({ classId: z.uuid(), className: z.string(), months: z.array(TrendPoint) })),
  })
  .meta({ id: 'Trends' });
export type TrendsDto = z.infer<typeof Trends>;
