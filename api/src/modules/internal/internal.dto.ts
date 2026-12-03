import { z } from 'zod';

export const SettleResponse = z
  .object({
    skipped: z.boolean(),
    lessonsSettled: z.number().int(),
    debits: z.number().int(),
    exhausted: z.number().int(),
    topUps: z.number().int(),
    ended: z.number().int(),
    expiredHolds: z.number().int(),
    reminders: z.number().int(),
    notificationsSent: z.number().int(),
    notificationsFailed: z.number().int(),
  })
  .meta({ id: 'SettleResult' });
export type SettleResponseDto = z.infer<typeof SettleResponse>;
