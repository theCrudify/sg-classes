import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/States';
import { CreateUserForm } from '../UserForms';

/** Creating an account shows only the form and, once done, the one-time password. */
export default async function NewUserPage() {
  const t = await getTranslations('admin.users');
  return (
    <>
      <PageHeader
        eyebrow={t('title')}
        title={t('newTitle')}
        description={t('help')}
        action={
          <Link href="/admin/users" className={buttonClass('ghost')}>
            <ArrowLeft />
            {t('backToList')}
          </Link>
        }
      />
      <Card className="max-w-3xl">
        <CreateUserForm />
      </Card>
    </>
  );
}
