import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { getMe } from '@/lib/api/session';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  const me = await getMe();
  if (me) redirect(`/${me.role}`);
  const t = await getTranslations('login');
  const points = [
    { index: '01', title: t('point1Title'), body: t('point1Body') },
    { index: '02', title: t('point2Title'), body: t('point2Body') },
    { index: '03', title: t('point3Title'), body: t('point3Body') },
  ];
  return (
    <main className="grid min-h-screen bg-surface lg:grid-cols-[1.08fr_1fr]">
      <section className="ledger-grid relative hidden flex-col justify-between border-r border-navy/20 bg-navy-deep p-12 text-white lg:flex xl:p-16">
        <div className="flex items-center justify-between border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <Image src="/brand/star-generation-mark.png" alt="" width={32} height={32} priority />
            <span className="text-sm font-semibold tracking-tight text-white">Star Generation</span>
          </div>
          <span className="num text-xs font-medium text-white/45">WIB · UTC+7</span>
        </div>
        <div className="my-auto max-w-lg py-10">
          <div aria-hidden className="mb-6 h-0.5 w-10 bg-gold" />
          <h2 className="text-3xl font-semibold leading-[1.18] tracking-[-0.025em] xl:text-[36px]">
            {t('heroTitle')} <span className="text-gold">{t('heroAccent')}</span>
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/65">{t('heroBody')}</p>
          <dl className="mt-10 divide-y divide-white/10 border-y border-white/10">
            {points.map((p) => (
              <div key={p.index} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-3 py-4">
                <dt className="num text-xs font-semibold text-gold">{p.index}</dt>
                <dd>
                  <span className="block text-sm font-semibold text-white">{p.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-white/55">{p.body}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex items-center justify-between border-t border-white/10 pt-6 text-xs text-white/40">
          <span>PT. Generasi Bintang Cemerlang</span>
          <span>Classes</span>
        </div>
      </section>
      <section className="flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 lg:invisible">
            <Image src="/brand/star-generation-mark.png" alt="" width={24} height={24} priority />
            <span className="text-sm font-semibold tracking-tight text-navy">Star Generation</span>
          </div>
          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-[25rem] flex-1 flex-col justify-center py-10">
          <div className="rounded-[var(--radius-card)] border border-cloud bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
            <Image
              src="/brand/star-generation-logo.png"
              alt="Star Generation"
              width={160}
              height={54}
              priority
              className="mb-7 h-auto w-36"
            />
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-navy">{t('title')}</h1>
            <p className="mt-1.5 mb-6 text-sm leading-relaxed text-muted">{t('subtitle')}</p>
            <LoginForm />
          </div>
          <p className="mt-5 text-center text-xs leading-relaxed text-muted">{t('noSignup')}</p>
        </div>
      </section>
    </main>
  );
}
