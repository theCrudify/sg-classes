import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { Sidebar, type NavItem } from '@/components/ui/Sidebar';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { logoutAction } from '@/features/auth/auth.actions';
import type { Me } from '@/lib/api/session';
import { NotificationBell } from './NotificationBell';

/** One shell for every role: sidebar, header with name, language and sign-out, one content width. */
export async function RoleShell({
  me,
  nav,
  home,
  children,
}: {
  me: Me;
  nav: NavItem[];
  home: string;
  children: ReactNode;
}) {
  const t = await getTranslations('common');
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar items={nav} home={home} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-end gap-3 border-b border-cloud bg-white px-4 py-3 sm:px-6">
          <span className="text-sm">
            <span className="font-medium">{me.fullName}</span>
          </span>
          <NotificationBell />
          <LanguageSwitcher />
          <a href="/account/password" className="text-sm text-muted underline-offset-4 hover:underline">
            {t('password')}
          </a>
          <form action={logoutAction}>
            <button type="submit" className="text-sm text-muted underline-offset-4 hover:underline">
              {t('signOut')}
            </button>
          </form>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
