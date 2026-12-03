import { getTranslations } from 'next-intl/server';
import { RoleShell } from '@/components/layout/RoleShell';
import type { NavGroup } from '@/components/ui/Sidebar';
import { requireRole } from '@/lib/api/session';

export default async function TutorLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('tutor');
  const t = await getTranslations('nav');
  const groups: NavGroup[] = [
    {
      label: t('groups.work'),
      items: [
        { href: '/tutor', label: t('home'), icon: 'home' },
        { href: '/tutor/schedule', label: t('schedule'), icon: 'schedule' },
        { href: '/tutor/logbooks', label: t('logbooks'), icon: 'logbooks' },
        { href: '/tutor/earnings', label: t('earnings'), icon: 'earnings' },
      ],
    },
  ];
  return (
    <RoleShell me={me} groups={groups} home="/tutor">
      {children}
    </RoleShell>
  );
}
