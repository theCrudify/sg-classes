'use server';

import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { ApiClient } from '@/lib/api/ApiClient';
import type { ActionResult } from '@/lib/api/errors';
import { LoginSchema } from './auth.schema';

/** Signs in with Supabase Auth (session cookie), then lands on the role's home from GET /me. */
export async function loginAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = LoginSchema.safeParse({ email: form.get('email'), password: form.get('password') });
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_FAILED',
        fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), [i.message]])),
      },
    };
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.session) return { ok: false, error: { code: 'UNAUTHENTICATED' } };
  const api = new ApiClient(process.env.API_URL ?? 'http://localhost:4000', data.session.access_token);
  let target: string;
  try {
    const me = await ApiClient.unwrap(api.http.GET('/me'));
    // D10: an account created by an admin changes its one-time password first.
    target = me.mustChangePassword ? '/account/password' : `/${me.role}`;
  } catch {
    await supabase.auth.signOut();
    return { ok: false, error: { code: 'UNAUTHENTICATED' } };
  }
  redirect(target);
}

export async function logoutAction(): Promise<void> {
  await (await supabaseServer()).auth.signOut();
  redirect('/login');
}
