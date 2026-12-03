import { z } from 'zod';
import { CLASS_STATUS } from '../../core/codes.generated.js';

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
    margin: z.number().int().describe('revenue − tutorCost, as the brief defines it'),
    consumedHours: z.number(),
    consumedValue: z.number().int().describe('Hours debited × package rate'),
    earnedMargin: z.number().int().describe('consumedValue − tutorCost'),
  })
  .meta({ id: 'ClassProfit' });
export type ClassProfitDto = z.infer<typeof ClassProfit>;

export const Profitability = z
  .object({
    items: z.array(ClassProfit),
    totals: z.object({
      revenue: z.number().int(),
      tutorCost: z.number().int(),
      margin: z.number().int(),
      earnedMargin: z.number().int(),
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
    classes: z.array(ClassProfit),
  })
  .meta({ id: 'Dashboard' });
export type DashboardDto = z.infer<typeof Dashboard>;
