import { z } from 'zod';

/** Hours entered by the admin, sent as whole minutes in 15-minute steps. */
export const RefundSchema = z.object({
  enrollmentId: z.uuid('invalid'),
  hours: z.coerce.number('positive').positive('positive').multipleOf(0.25, 'invalid'),
  reason: z.string().trim().min(3, 'tooShort').max(500, 'invalid'),
});
export const RefundPaidSchema = z.object({
  id: z.uuid('invalid'),
  reference: z.string().trim().min(1, 'required').max(100, 'invalid'),
});
