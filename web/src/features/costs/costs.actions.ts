'use server';

import { z } from 'zod';
import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { costService } from './costs.service';

const CostSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'invalid'),
  classId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid('invalid').nullable()),
  category: z.enum(['room', 'marketing', 'admin', 'other'], 'required'),
  amount: z.coerce.number('positive').int('invalid').positive('positive'),
  note: z
    .string()
    .trim()
    .max(300, 'invalid')
    .optional()
    .transform((v) => v || null),
});

export async function createCostAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(CostSchema, Object.fromEntries(form.entries()));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await costService()).create(p.data);
  }, ['/admin/costs', '/admin', '/admin/reports']);
}

export async function deleteCostAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const id = String(form.get('id') ?? '');
  if (!z.uuid().safeParse(id).success) return { ok: false, error: { code: 'VALIDATION_FAILED' } };
  return runAction(async () => {
    await (await costService()).remove(id);
  }, ['/admin/costs', '/admin', '/admin/reports']);
}
