import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { userService } from '@/features/users/users.service';
import { CreateUserForm, ToggleActive } from './UserForms';

/** D10: no self sign-up; admins create and deactivate tutor and student accounts. */
export default async function AdminUsersPage() {
  const t = await getTranslations('admin.users');
  const page = await (await userService()).list();
  return (
    <>
      <PageHeader title={t('title')} />
      <Card className="mb-6">
        <CreateUserForm />
        <p className="mt-3 text-xs text-muted">{t('help')}</p>
      </Card>
      <Table caption={t('title')}>
        <thead>
          <tr>
            <Th>{t('name')}</Th>
            <Th>{t('role')}</Th>
            <Th>{t('status')}</Th>
            <Th>{t('actions')}</Th>
          </tr>
        </thead>
        <tbody>
          {page.items.map((u) => (
            <Tr key={u.id}>
              <Td>
                {u.fullName}
                <span className="block text-xs text-muted">{u.email}</span>
              </Td>
              <Td>
                <StatusBadge group="roles" code={u.role} />
              </Td>
              <Td>
                <Badge tone={u.isActive ? 'success' : 'muted'}>
                  {u.isActive ? t('active') : t('inactive')}
                </Badge>
                {u.mustChangePassword && <span className="block text-xs text-muted">{t('mustChange')}</span>}
              </Td>
              <Td>
                {u.role !== 'admin' && <ToggleActive id={u.id} name={u.fullName} active={u.isActive} />}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
