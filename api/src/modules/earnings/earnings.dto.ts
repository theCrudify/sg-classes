import { z } from 'zod';
import type { RequestDto } from '../../core/middlewares/validate.js';

const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM.');

export const EarningLine = z
  .object({
    lessonId: z.uuid(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    minutes: z.number().int(),
    rate: z.number().int(),
    amount: z.number().int(),
    tutorId: z.uuid(),
    tutorName: z.string(),
  })
  .meta({ id: 'EarningLine' });
export const EarningsPreview = z
  .object({ lines: z.array(EarningLine), total: z.number().int() })
  .meta({ id: 'EarningsPreview' });
export type EarningsPreviewDto = z.infer<typeof EarningsPreview>;

/** I2: every lesson with where it stands on the way to being paid. */
export const EARNING_STATUS = {
  upcoming: 'upcoming',
  awaiting_entry: 'awaiting_entry',
  awaiting_approval: 'awaiting_approval',
  approved: 'approved',
} as const;
export const StatementLine = z
  .object({
    lessonId: z.uuid(),
    className: z.string(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    minutes: z.number().int(),
    rate: z.number().int(),
    amount: z.number().int(),
    status: z.enum(EARNING_STATUS),
  })
  .meta({ id: 'StatementLine' });
export type StatementLineDto = z.infer<typeof StatementLine>;
export const EarningsStatement = z
  .object({
    month: z.string(),
    lines: z.array(StatementLine),
    monthApproved: z.number().int(),
    monthPending: z.number().int(),
    allTimeApproved: z.number().int(),
  })
  .meta({ id: 'EarningsStatement' });
export type EarningsStatementDto = z.infer<typeof EarningsStatement>;

export const TutorEarningsRow = z
  .object({
    tutorId: z.uuid(),
    tutorName: z.string(),
    lessons: z.number().int(),
    minutes: z.number().int(),
    amount: z.number().int(),
  })
  .meta({ id: 'TutorEarningsRow' });
export const TutorEarningsReport = z
  .object({ month: z.string(), items: z.array(TutorEarningsRow), total: z.number().int() })
  .meta({ id: 'TutorEarningsReport' });
export type TutorEarningsReportDto = z.infer<typeof TutorEarningsReport>;

export const MonthQueryRequest = { query: z.object({ month: monthKey.optional() }).strict() };
export type MonthQueryDto = RequestDto<typeof MonthQueryRequest>;
