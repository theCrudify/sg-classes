import { getTranslations } from 'next-intl/server';
import { RoleShell } from '@/components/layout/RoleShell';
import { requireRole } from '@/lib/api/session';

export default async function TutorLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('tutor');
  const t = await getTranslations('nav');
  const nav = [
    { href: '/tutor', label: t('home') },
    { href: '/tutor/schedule', label: t('schedule') },
    { href: '/tutor/logbooks', label: t('logbooks') },
    { href: '/tutor/earnings', label: t('earnings') },
  ];
  return (
    <RoleShell me={me} nav={nav} home="/tutor">
      {children}
    </RoleShell>
  );
}
