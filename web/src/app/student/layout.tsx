import { getTranslations } from 'next-intl/server';
import { RoleShell } from '@/components/layout/RoleShell';
import { requireRole } from '@/lib/api/session';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('student');
  const t = await getTranslations('nav');
  const nav = [
    { href: '/student', label: t('myClasses') },
    { href: '/student/catalog', label: t('catalog') },
    { href: '/student/invoices', label: t('invoices') },
  ];
  return (
    <RoleShell me={me} nav={nav} home="/student">
      {children}
    </RoleShell>
  );
}
