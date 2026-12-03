'use server';

import { z } from 'zod';
import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { payoutService } from './payouts.service';

const GenerateSchema = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'invalid') });
const PaidSchema = z.object({
  id: z.uuid('invalid'),
  reference: z.string().trim().min(1, 'required').max(100, 'invalid'),
});

export async function generatePayoutsAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(GenerateSchema, { month: form.get('month') });
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await payoutService()).generate(p.data.month);
  }, ['/admin/payouts']);
}

export async function markPayoutPaidAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(PaidSchema, Object.fromEntries(form.entries()));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await payoutService()).markPaid(p.data.id, p.data.reference);
  }, ['/admin/payouts']);
}
