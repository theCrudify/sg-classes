import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Callout, Card } from '@/components/ui/Card';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { getMe } from '@/lib/api/session';
import { PasswordForm } from './PasswordForm';

/** D10: required at first sign-in; available any time from the header. */
export default async function PasswordPage() {
  const me = await getMe();
  if (!me) redirect('/login');
  const t = await getTranslations('account');
  const tc = await getTranslations('common');
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-5 px-4 py-10">
      <div className="flex items-center justify-between">
        {!me.mustChangePassword ? (
          <Link href={`/${me.role}`} className={buttonClass('ghost', 'sm')}>
            <ArrowLeft />
            {tc('cancel')}
          </Link>
        ) : (
          <div className="flex items-center gap-2">
            <Image src="/brand/star-generation-mark.png" alt="" width={24} height={24} />
            <span className="text-sm font-semibold text-navy">Star Generation</span>
          </div>
        )}
        <LanguageSwitcher />
      </div>
      <Card className="flex flex-col gap-4 p-6 sm:p-7">
        <h1 className="text-xl font-semibold tracking-tight text-navy">{t('title')}</h1>
        {me.mustChangePassword && <Callout>{t('firstSignIn', { name: me.fullName })}</Callout>}
        <PasswordForm />
      </Card>
    </main>
  );
}
