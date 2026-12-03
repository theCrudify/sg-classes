import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, CalendarClock, Clock, GraduationCap, Receipt, Search } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Callout, Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { HoursBar } from '@/components/ui/HoursBar';
import { Money } from '@/components/ui/Money';
import { EmptyState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { enrollmentService } from '@/features/enrollments/enrollments.service';
import { invoiceService } from '@/features/invoices/invoices.service';
import { getFeatures } from '@/features/meta/meta.service';
import { getMe } from '@/lib/api/session';
import { formatHours } from '@/lib/format/money';
import { TopUpButton } from './TopUpButton';

export default async function StudentHome() {
  const t = await getTranslations('student.home');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const [me, classes, invoices, features] = await Promise.all([
    getMe(),
    (await enrollmentService()).myClasses(),
    (await invoiceService()).studentList(),
    getFeatures(),
  ]);
  const unpaid = invoices.items.filter((i) => i.status === 'unpaid');
  const pendingStart = unpaid.filter((i) => !classes.some((c) => c.openInvoice?.id === i.id));
  const totalMinutes = classes.reduce((s, c) => s + c.balanceMinutes, 0);
  const next = classes
    .filter((c) => c.nextLessonAt)
    .sort((a, b) => a.nextLessonAt!.localeCompare(b.nextLessonAt!))[0];
  const dueTotal = unpaid.reduce((s, i) => s + i.amountDue, 0);
  const firstName = me?.fullName.split(' ')[0] ?? '';

  return (
    <div className="flex flex-col gap-5">
      <section className="relative overflow-hidden rounded-[var(--radius-card)] bg-navy-deep p-5 text-white shadow-[var(--shadow-pop)] sm:p-6">
        <div aria-hidden className="absolute -right-16 -top-24 size-72 rounded-full bg-gold/15 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-sm text-white/60">{t('hello')}</p>
            <h1 className="mt-1 text-[28px] font-semibold tracking-tight">
              {t('greeting', { name: firstName })}
            </h1>
          </div>
          <Link href="/student/catalog" className={buttonClass('accent')}>
            <Search />
            {t('findClass')}
          </Link>
        </div>
        <dl className="relative mt-6 grid gap-6 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-[var(--radius-card)] bg-white/10 text-gold">
              <Clock className="size-5" />
            </span>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-white/50">
                {t('summaryHours')}
              </dt>
              <dd className="num mt-1 text-2xl font-semibold">
                {tc('hours', { hours: formatHours(totalMinutes, locale) })}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-[var(--radius-card)] bg-white/10 text-gold">
              <CalendarClock className="size-5" />
            </span>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-white/50">
                {t('nextLesson')}
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {next?.nextLessonAt ? <DateTimeWIB iso={next.nextLessonAt} /> : t('noUpcoming')}
              </dd>
              {next && <dd className="text-xs text-white/60">{next.className}</dd>}
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-[var(--radius-card)] bg-white/10 text-gold">
              <Receipt className="size-5" />
            </span>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-white/50">
                {t('summaryDue')}
              </dt>
              <dd className="mt-1 text-2xl font-semibold">
                {dueTotal > 0 ? (
                  <Money amount={dueTotal} />
                ) : (
                  <span className="text-base font-medium text-white/70">{t('nothingDue')}</span>
                )}
              </dd>
            </div>
          </div>
        </dl>
      </section>

      {pendingStart.map((i) => (
        <Callout key={i.id} icon={<Receipt />}>
          <span className="font-semibold">{t('pendingInvoice', { className: i.className })}</span>{' '}
          <Money amount={i.amountDue} /> · {t('dueBy')} <DateTimeWIB iso={i.dueAt} />{' '}
          <Link
            href="/student/invoices"
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-4"
          >
            {t('payNow')} <ArrowRight className="size-3.5" />
          </Link>
        </Callout>
      ))}

      <section>
        <h2 className="mb-4 text-lg font-semibold">{t('title')}</h2>
        {classes.length === 0 ? (
          <EmptyState
            icon={<GraduationCap />}
            title={t('empty')}
            description={t('emptyHint')}
            action={
              <Link href="/student/catalog" className={buttonClass('primary', 'sm')}>
                <Search />
                {t('findClass')}
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {classes.map((c) => (
              <Card key={c.enrollmentId} className="flex flex-col gap-5 p-0 sm:p-0">
                <div className="flex items-start justify-between gap-3 border-b border-cloud/70 px-5 pb-4 pt-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-card)] bg-navy text-gold">
                      <GraduationCap className="size-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold leading-tight">
                        <Link href={`/student/classes/${c.classId}`} className="hover:underline">
                          {c.className}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-sm text-muted">{t('tutor', { name: c.tutorName })}</p>
                    </div>
                  </div>
                  <StatusBadge group="enrollment_statuses" code={c.status} />
                </div>
                <div className="flex flex-col gap-4 px-5">
                  <div>
                    <p className="num text-3xl font-semibold tracking-tight">
                      {formatHours(c.balanceMinutes, locale)}
                      <span className="ml-1 text-sm font-medium text-muted">
                        / {c.packageHours} {t('hoursUnit')}
                      </span>
                    </p>
                    <div className="mt-2">
                      <HoursBar
                        minutes={c.balanceMinutes}
                        ofMinutes={c.packageHours * 60}
                        low={c.lowBalance}
                        label={tc('hoursLeft', {
                          hours: formatHours(c.balanceMinutes, locale),
                          total: c.packageHours,
                        })}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <CalendarClock className="size-4 text-muted" />
                    {c.nextLessonAt ? (
                      <DateTimeWIB iso={c.nextLessonAt} />
                    ) : (
                      <span className="text-muted">
                        {c.status === 'exhausted' ? t('topUpToSeeSchedule') : t('noUpcoming')}
                      </span>
                    )}
                  </div>
                  {c.lowBalance && (
                    <Callout tone="danger">
                      {c.balanceMinutes === 0 ? t('outOfHours') : t('lowBalance')}
                    </Callout>
                  )}
                  {c.openInvoice && (
                    <p className="text-sm">
                      {t('invoiceDue', { number: c.openInvoice.number })}{' '}
                      <Money amount={c.openInvoice.amount} className="font-semibold" />
                    </p>
                  )}
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-cloud/70 bg-canvas px-5 py-3">
                  <Link href={`/student/classes/${c.classId}`} className={buttonClass('ghost', 'sm')}>
                    {t('openClass')} <ArrowRight />
                  </Link>
                  {c.openInvoice && (
                    <Link href="/student/invoices" className={buttonClass('accent', 'sm')}>
                      {t('payNow')}
                    </Link>
                  )}
                  {features.packages &&
                    c.packages.length > 0 &&
                    (!c.openInvoice || c.openInvoice.kind === 'top_up') && (
                      <TopUpButton
                        enrollmentId={c.enrollmentId}
                        packages={c.packages.filter((p) => p.isActive)}
                      />
                    )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
