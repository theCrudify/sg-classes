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
export type CodesResponseDto = z.infer<typeof CodesResponse>;
