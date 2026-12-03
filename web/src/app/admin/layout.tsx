import { getTranslations } from 'next-intl/server';
import { RoleShell } from '@/components/layout/RoleShell';
import { requireRole } from '@/lib/api/session';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('admin');
  const t = await getTranslations('nav');
  const nav = [
    { href: '/admin', label: t('dashboard') },
    { href: '/admin/classes', label: t('classes') },
    { href: '/admin/students', label: t('students') },
    { href: '/admin/invoices', label: t('invoices') },
    { href: '/admin/logbooks', label: t('logbooks') },
    { href: '/admin/tutors', label: t('tutorEarnings') },
    { href: '/admin/audit', label: t('audit') },
    { href: '/admin/settings', label: t('settings') },
  ];
  return (
    <RoleShell me={me} nav={nav} home="/admin">
      {children}
    </RoleShell>
  );
}
