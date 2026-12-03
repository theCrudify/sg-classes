import { getTranslations } from 'next-intl/server';
import { RoleShell } from '@/components/layout/RoleShell';
import { requireRole } from '@/lib/api/session';
import { getFeatures } from '@/features/meta/meta.service';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('admin');
  const t = await getTranslations('nav');
  const features = await getFeatures();
  const nav = [
    { href: '/admin', label: t('dashboard') },
    { href: '/admin/classes', label: t('classes') },
    { href: '/admin/students', label: t('students') },
    { href: '/admin/invoices', label: t('invoices') },
    ...(features.refunds ? [{ href: '/admin/refunds', label: t('refunds') }] : []),
    { href: '/admin/logbooks', label: t('logbooks') },
    { href: '/admin/tutors', label: t('tutorEarnings') },
    ...(features.payouts ? [{ href: '/admin/payouts', label: t('payouts') }] : []),
    ...(features.costsForecast
      ? [
          { href: '/admin/reports', label: t('reports') },
          { href: '/admin/costs', label: t('costs') },
        ]
      : []),
    { href: '/admin/audit', label: t('audit') },
    { href: '/admin/users', label: t('users') },
    { href: '/admin/settings', label: t('settings') },
  ];
  return (
    <RoleShell me={me} nav={nav} home="/admin">
      {children}
    </RoleShell>
  );
}
