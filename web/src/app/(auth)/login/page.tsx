import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { BookOpen, Clock, Wallet } from 'lucide-react';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { getMe } from '@/lib/api/session';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  const me = await getMe();
  if (me) redirect(`/${me.role}`);
  const t = await getTranslations('login');
  const points = [
    { icon: <Clock />, title: t('point1Title'), body: t('point1Body') },
    { icon: <BookOpen />, title: t('point2Title'), body: t('point2Body') },
    { icon: <Wallet />, title: t('point3Title'), body: t('point3Body') },
  ];
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-navy-deep p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute -right-32 -top-32 size-96 rounded-full bg-gold/10 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 -left-20 size-96 rounded-full bg-navy/60 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Image src="/brand/star-generation-mark.png" alt="" width={40} height={40} priority />
          <span className="text-sm font-bold tracking-[0.2em]">STAR GENERATION</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            {t('heroTitle')} <span className="text-gold">{t('heroAccent')}</span>
          </h2>
          <p className="mt-4 text-base text-white/70">{t('heroBody')}</p>
          <ul className="mt-10 flex flex-col gap-5">
            {points.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-card)] bg-white/10 text-gold [&_svg]:size-5">
                  {p.icon}
                </span>
                <span>
                  <span className="block font-semibold">{p.title}</span>
                  <span className="block text-sm text-white/60">{p.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">PT. Generasi Bintang Cemerlang</p>
      </section>
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex justify-end">
          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <Image
            src="/brand/star-generation-logo.png"
            alt="Star Generation"
            width={180}
            height={60}
            priority
            className="mb-10 h-auto w-40"
          />
          <h1 className="text-[28px] font-semibold tracking-tight">{t('title')}</h1>
          <p className="mb-8 mt-2 text-sm text-muted">{t('subtitle')}</p>
          <LoginForm />
          <p className="mt-8 text-xs text-muted">{t('noSignup')}</p>
        </div>
      </section>
    </main>
  );
}
