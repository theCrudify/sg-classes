import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { getLocale, getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler } from '@/features/meta/meta.service';
import { userService } from '@/features/users/users.service';
import { ToggleActive } from './UserForms';

/** D10: no self sign-up; admins create and deactivate tutor and student accounts. */
export default async function AdminUsersPage() {
  const t = await getTranslations('admin.users');
  const [page, label] = await Promise.all([
    userService().then((s) => s.list()),
    getLocale().then(codeLabeler),
  ]);
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('help')}
        action={
          <Link href="/admin/users/new" className={buttonClass('primary')}>
            <UserPlus />
            {t('create')}
          </Link>
        }
      />
      <DataTable
        caption={t('title')}
        columns={[
          { label: t('name') },
          { label: t('role') },
          { label: t('status') },
          { label: t('actions'), sortable: false },
        ]}
        rows={page.items.map((u) => ({
          id: u.id,
          values: [
            `${u.fullName} ${u.email}`,
            label('roles', u.role),
            u.isActive ? t('active') : t('inactive'),
            null,
          ],
          cells: [
            <span key="n">
              {u.fullName}
              <span className="block text-xs text-muted">{u.email}</span>
            </span>,
            <StatusBadge key="r" group="roles" code={u.role} />,
            <span key="s">
              <Badge tone={u.isActive ? 'success' : 'muted'}>
                {u.isActive ? t('active') : t('inactive')}
              </Badge>
              {u.mustChangePassword && <span className="block text-xs text-muted">{t('mustChange')}</span>}
            </span>,
            u.role !== 'admin' ? (
              <ToggleActive key="a" id={u.id} name={u.fullName} active={u.isActive} />
            ) : null,
          ],
        }))}
      />
    </>
  );
}
