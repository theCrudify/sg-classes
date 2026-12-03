import { z } from 'zod';

export const ClaimSchema = z.object({
  id: z.uuid('invalid'),
  reference: z.string().trim().min(3, 'tooShort').max(100, 'invalid'),
});
export const MarkPaidSchema = z.object({
  id: z.uuid('invalid'),
  method: z.enum(['bank_transfer', 'cash', 'other'], 'required'),
  reference: z.string().trim().min(1, 'required').max(100, 'invalid'),
});
export const ReasonSchema = z.object({
  id: z.uuid('invalid'),
  reason: z.string().trim().min(3, 'tooShort').max(500, 'invalid'),
});
