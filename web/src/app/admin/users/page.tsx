import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { userService } from '@/features/users/users.service';
import { ToggleActive } from './UserForms';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

/** D10: no self sign-up; admins create and deactivate tutor and student accounts. */
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/admin/users'>>(await searchParams);
  const t = await getTranslations('admin.users');
  const page = await userService().then((s) => s.list(params));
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
        server={serverList(page, params)}
        columns={[
          { label: t('name'), sortKey: 'name' },
          { label: t('role'), sortKey: 'role' },
          { label: t('status'), sortKey: 'status' },
          { label: t('actions') },
        ]}
        rows={page.items.map((u) => ({
          id: u.id,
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
