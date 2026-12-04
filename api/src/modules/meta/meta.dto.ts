import { z } from 'zod';
import { BADGE_TONE } from '../../core/codes.generated.js';

export const CodeItem = z
  .object({
    code: z.string(),
    labelEn: z.string(),
    labelId: z.string(),
    sortOrder: z.number().int(),
    tone: z.enum(BADGE_TONE),
    flags: z.record(z.string(), z.boolean()),
  })
  .meta({ id: 'CodeItem' });

export const CodesResponse = z
  .object({ groups: z.record(z.string(), z.array(CodeItem)) })
  .meta({ id: 'Codes', description: 'Reference codes grouped by table, e.g. groups.invoice_statuses' });
export const Features = z
  .object({
    packages: z.boolean(),
    refunds: z.boolean(),
    notifications: z.boolean(),
    payouts: z.boolean(),
    costsForecast: z.boolean(),
    lessonRules: z
      .object({ minMinutes: z.number().int(), maxMinutes: z.number().int(), stepMinutes: z.number().int() })
      .describe('Allowed lesson length from app_settings'),
  })
  .meta({ id: 'Features', description: 'Which extensions are switched on (A7.1 quality gate)' });
export type FeaturesDto = z.infer<typeof Features>;

export type CodesResponseDto = z.infer<typeof CodesResponse>;
