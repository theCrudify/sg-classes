import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Callout, Card } from '@/components/ui/Card';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { getMe } from '@/lib/api/session';
import { PasswordForm } from './PasswordForm';

/** D10: required at first sign-in; available any time from the header. */
export default async function PasswordPage() {
  const me = await getMe();
  if (!me) redirect('/login');
  const t = await getTranslations('account');
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex justify-end">
        <LanguageSwitcher />
      </div>
      <Card className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        {me.mustChangePassword && <Callout>{t('firstSignIn', { name: me.fullName })}</Callout>}
        <PasswordForm />
      </Card>
    </main>
  );
}
