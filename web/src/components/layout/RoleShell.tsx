import type { ReactNode } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import { Sidebar, type NavGroup } from '@/components/ui/Sidebar';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { logoutAction } from '@/features/auth/auth.actions';
import { codeLabel } from '@/features/meta/meta.service';
import type { Me } from '@/lib/api/session';
import { NotificationBell } from './NotificationBell';

/** One shell for every role: sidebar, a slim header with the bell and language, one content width. */
export async function RoleShell({
  me,
  groups,
  home,
  children,
}: {
  me: Me;
  groups: NavGroup[];
  home: string;
  children: ReactNode;
}) {
  const [t, locale] = await Promise.all([getTranslations('common'), getLocale()]);
  const role = await codeLabel('roles', me.role, locale);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar
        groups={groups}
        home={home}
        user={{ name: me.fullName, role }}
        labels={{ password: t('password'), signOut: t('signOut'), menu: t('menu') }}
        logout={logoutAction}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-13 z-20 flex h-13 items-center justify-between gap-3 border-b border-cloud bg-white/90 px-4 backdrop-blur-md sm:px-6 md:top-0 lg:px-8">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="rounded-[var(--radius-control)] border border-cloud bg-canvas px-2 py-0.5 font-medium text-navy">
              {role}
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="hidden truncate sm:inline">{me.fullName}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <LanguageSwitcher />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
