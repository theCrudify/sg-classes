import { getTranslations } from 'next-intl/server';
import { RoleShell } from '@/components/layout/RoleShell';
import type { NavGroup } from '@/components/ui/Sidebar';
import { requireRole } from '@/lib/api/session';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('student');
  const t = await getTranslations('nav');
  const groups: NavGroup[] = [
    {
      label: t('groups.learning'),
      items: [
        { href: '/student', label: t('myClasses'), icon: 'home' },
        { href: '/student/catalog', label: t('catalog'), icon: 'catalog' },
        { href: '/student/invoices', label: t('invoices'), icon: 'invoices' },
      ],
    },
  ];
  return (
    <RoleShell me={me} groups={groups} home="/student">
      {children}
    </RoleShell>
  );
}
