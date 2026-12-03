import { getTranslations } from 'next-intl/server';
import { RoleShell } from '@/components/layout/RoleShell';
import type { NavGroup } from '@/components/ui/Sidebar';
import { getFeatures } from '@/features/meta/meta.service';
import { requireRole } from '@/lib/api/session';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('admin');
  const [t, features] = await Promise.all([getTranslations('nav'), getFeatures()]);
  const groups: NavGroup[] = [
    {
      label: t('groups.overview'),
      items: [
        { href: '/admin', label: t('dashboard'), icon: 'dashboard' },
        ...(features.costsForecast
          ? [{ href: '/admin/reports', label: t('reports'), icon: 'reports' as const }]
          : []),
      ],
    },
    {
      label: t('groups.teaching'),
      items: [
        { href: '/admin/classes', label: t('classes'), icon: 'classes' },
        { href: '/admin/students', label: t('students'), icon: 'students' },
        { href: '/admin/logbooks', label: t('logbooks'), icon: 'logbooks' },
      ],
    },
    {
      label: t('groups.money'),
      items: [
        { href: '/admin/invoices', label: t('invoices'), icon: 'invoices' },
        ...(features.refunds
          ? [{ href: '/admin/refunds', label: t('refunds'), icon: 'refunds' as const }]
          : []),
        { href: '/admin/tutors', label: t('tutorEarnings'), icon: 'earnings' },
        ...(features.payouts
          ? [{ href: '/admin/payouts', label: t('payouts'), icon: 'payouts' as const }]
          : []),
        ...(features.costsForecast
          ? [{ href: '/admin/costs', label: t('costs'), icon: 'costs' as const }]
          : []),
      ],
    },
    {
      label: t('groups.system'),
      items: [
        { href: '/admin/users', label: t('users'), icon: 'users' },
        { href: '/admin/audit', label: t('audit'), icon: 'audit' },
        { href: '/admin/settings', label: t('settings'), icon: 'settings' },
      ],
    },
  ];
  return (
    <RoleShell me={me} groups={groups} home="/admin">
      {children}
    </RoleShell>
  );
}
