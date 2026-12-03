import { z } from 'zod';

/** Hours entered by the admin, sent as whole minutes in 15-minute steps. */
export const RefundSchema = z.object({
  enrollmentId: z.uuid('invalid'),
  hours: z.coerce.number('positive').positive('positive').multipleOf(0.25, 'invalid'),
  reason: z.string().trim().min(3, 'tooShort').max(500, 'invalid'),
  asCredit: z
    .string()
    .optional()
    .transform((v) => v === 'on'),
});

/** Signed hours (e.g. 1 or -0.5) with a required reason (D10). */
export const AdjustmentSchema = z.object({
  enrollmentId: z.uuid('invalid'),
  hours: z.coerce
    .number('invalid')
    .multipleOf(0.25, 'invalid')
    .refine((h) => h !== 0, 'invalid'),
  reason: z.string().trim().min(3, 'tooShort').max(500, 'invalid'),
});
export const RefundPaidSchema = z.object({
  id: z.uuid('invalid'),
  reference: z.string().trim().min(1, 'required').max(100, 'invalid'),
});
