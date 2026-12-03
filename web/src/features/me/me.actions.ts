'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ApiClient } from '@/lib/api/ApiClient';
import { getAccessToken, getApi } from '@/lib/api/session';
import { isLocale, LOCALE_COOKIE } from '@/i18n/locale';

/** C8: the cookie for this browser, and PATCH /me so the choice follows the user. */
export async function setLocaleAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  if (await getAccessToken()) {
    await ApiClient.unwrap((await getApi()).http.PATCH('/me', { body: { preferredLocale: locale } }));
  }
  revalidatePath('/', 'layout');
}
