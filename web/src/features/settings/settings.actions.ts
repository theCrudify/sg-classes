'use server';

import { z } from 'zod';
import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { settingsService } from './settings.service';

const SettingSchema = z.object({
  key: z.string().min(1, 'required'),
  type: z.enum(['int', 'text', 'bool']),
  value: z.string().optional(),
});

export async function updateSettingAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(SettingSchema, Object.fromEntries(form.entries()));
  if (!p.ok) return p.result;
  const { key, type, value } = p.data;
  const typed = type === 'int' ? Number(value) : type === 'bool' ? value === 'on' : String(value ?? '');
  if (type === 'int' && !Number.isInteger(typed))
    return { ok: false, error: { code: 'VALIDATION_FAILED', fieldErrors: { value: ['invalid'] } } };
  return runAction(async () => {
    await (await settingsService()).update(key, typed);
  }, ['/admin/settings']);
}
