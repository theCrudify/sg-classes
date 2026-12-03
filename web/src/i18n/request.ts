import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { getMe } from '@/lib/api/session';
import { LOCALE_COOKIE, resolveLocale } from './locale';

export default getRequestConfig(async () => {
  const [cookieStore, headerList, me] = await Promise.all([cookies(), headers(), getMe()]);
  const locale = resolveLocale(
    me?.preferredLocale,
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerList.get('accept-language'),
  );
  return {
    locale,
    timeZone: 'Asia/Jakarta',
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
