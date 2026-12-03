'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { getMe } from '@/lib/api/session';
import { userService } from './users.service';

const CreateSchema = z.object({
  email: z.email('invalidEmail'),
  fullName: z.string().trim().min(2, 'tooShort').max(120, 'invalid'),
  role: z.enum(['tutor', 'student'], 'required'),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null)
    .pipe(
      z
        .string()
        .regex(/^\+[1-9][0-9]{7,14}$/, 'invalid')
        .nullable(),
    ),
});
const PasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'passwordRules')
      .regex(/[A-Za-z]/, 'passwordRules')
      .regex(/[0-9]/, 'passwordRules'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'passwordMismatch', path: ['confirm'] });

/** Returns the one-time password once, for the admin to hand over. */
export async function createUserAction(
  _prev: ActionResult<string> | null,
  form: FormData,
): Promise<ActionResult<string>> {
  const p = parseForm(CreateSchema, Object.fromEntries(form.entries()));
  if (!p.ok) return p.result;
  return runAction(
    async () => (await (await userService()).create(p.data)).temporaryPassword,
    ['/admin/users'],
  );
}

export async function setActiveAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const id = String(form.get('id') ?? '');
  if (!z.uuid().safeParse(id).success) return { ok: false, error: { code: 'VALIDATION_FAILED' } };
  return runAction(async () => {
    await (await userService()).setActive(id, form.get('isActive') === 'true');
  }, ['/admin/users']);
}

export async function changePasswordAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(PasswordSchema, Object.fromEntries(form.entries()));
  if (!p.ok) return p.result;
  const result = await runAction(async () => {
    await (await userService()).changePassword(p.data.password);
  });
  if (!result.ok) return result;
  const me = await getMe();
  redirect(me ? `/${me.role}` : '/login');
}
