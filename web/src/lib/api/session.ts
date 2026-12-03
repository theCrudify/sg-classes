import { cache } from 'react';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { ApiClient, ApiError } from './ApiClient';
import type { components } from './schema';

export type Me = components['schemas']['Me'];
export type Role = Me['role'];

/** The caller's access token from the Supabase session cookie (verified by the API). */
export const getAccessToken = cache(async (): Promise<string | undefined> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token;
});

/** One ApiClient per request, deduped by React cache(). */
export const getApi = cache(
  async () => new ApiClient(process.env.API_URL ?? 'http://localhost:4000', await getAccessToken()),
);

/** GET /me once per request; null when signed out or the token is no longer valid. */
export const getMe = cache(async (): Promise<Me | null> => {
  if (!(await getAccessToken())) return null;
  try {
    return await ApiClient.unwrap((await getApi()).http.GET('/me'));
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
});

/** Role layouts: signed out → /login; wrong role → its own home. Convenience only; the API guards. */
export async function requireRole(role: Role): Promise<Me> {
  const me = await getMe();
  if (!me) redirect('/login');
  if (me.mustChangePassword) redirect('/account/password');
  if (me.role !== role) redirect(`/${me.role}`);
  return me;
}
