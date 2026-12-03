import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { getMe } from '@/lib/api/session';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  const me = await getMe();
  if (me) redirect(`/${me.role}`);
  const t = await getTranslations('login');
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <Image
          src="/brand/star-generation-logo.png"
          alt="Star Generation"
          width={180}
          height={48}
          priority
          className="h-auto w-44"
        />
        <LanguageSwitcher />
      </div>
      <Card>
        <h1 className="mb-1 text-2xl font-semibold">{t('title')}</h1>
        <p className="mb-6 text-sm text-muted">{t('subtitle')}</p>
        <LoginForm />
      </Card>
      <p className="text-center text-xs text-muted">{t('noSignup')}</p>
    </main>
  );
}
