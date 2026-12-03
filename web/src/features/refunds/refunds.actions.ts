'use server';

import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { refundService } from './refunds.service';
import { RefundPaidSchema, RefundSchema } from './refunds.schema';

const fields = (form: FormData) => Object.fromEntries(form.entries());

export async function createRefundAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(RefundSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await refundService()).create(p.data.enrollmentId, Math.round(p.data.hours * 60), p.data.reason);
  }, ['/admin/students', '/admin/refunds', '/admin']);
}

export async function markRefundPaidAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(RefundPaidSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await refundService()).markPaid(p.data.id, p.data.reference);
  }, ['/admin/refunds']);
}
