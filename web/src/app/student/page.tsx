import { HowItWorks } from '@/components/ui/HowItWorks';
import { TodoList } from '@/components/ui/TodoList';
import { formatDateTime } from '@/lib/format/time';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, CalendarClock, GraduationCap, Search } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Callout, Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { HoursBar } from '@/components/ui/HoursBar';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { enrollmentService } from '@/features/enrollments/enrollments.service';
import { invoiceService } from '@/features/invoices/invoices.service';
import { getFeatures } from '@/features/meta/meta.service';
import { getMe } from '@/lib/api/session';
import { formatHours, formatRupiah } from '@/lib/format/money';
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
  const todos = [
    ...pendingStart.map((i) => ({
      key: i.id,
      text: t('pendingInvoice', { className: i.className }),
      hint: t('todoPayHint', { amount: formatRupiah(i.amountDue), date: formatDateTime(i.dueAt, locale) }),
      href: '/student/invoices',
      action: t('payNow'),
      urgent: true,
    })),
    ...classes
      .filter((c) => c.openInvoice)
      .map((c) => ({
        key: c.openInvoice!.id,
        text: t('todoTopUp', { className: c.className }),
        hint: t('todoTopUpHint', {
          amount: formatRupiah(c.openInvoice!.amount),
          hours: formatHours(c.balanceMinutes, locale),
        }),
        href: '/student/invoices',
        action: t('payNow'),
        urgent: c.balanceMinutes === 0,
      })),
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={t('hello')}
        title={t('greeting', { name: firstName })}
        action={
          <Link href="/student/catalog" className={buttonClass('accent')}>
            <Search />
            {t('findClass')}
          </Link>
        }
      />
      <TodoList title={t('todoTitle')} done={t('allDone')} items={todos} />
      <StatStrip>
        <Stat
          emphasis
          label={t('summaryHours')}
          value={tc('hours', { hours: formatHours(totalMinutes, locale) })}
          hint={t('summaryHoursHint', { count: classes.length })}
        />
        <Stat
          label={t('nextLesson')}
          value={
            <span className="text-base font-semibold">
              {next?.nextLessonAt ? <DateTimeWIB iso={next.nextLessonAt} /> : t('noUpcoming')}
            </span>
          }
          hint={next?.className}
        />
        <Stat
          label={t('summaryDue')}
          value={
            dueTotal > 0 ? (
              <Money amount={dueTotal} />
            ) : (
              <span className="text-base font-semibold">{t('nothingDue')}</span>
            )
          }
          href={dueTotal > 0 ? '/student/invoices' : undefined}
        />
      </StatStrip>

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
      <HowItWorks
        title={t('howTitle')}
        steps={[t('how1'), t('how2'), t('how3'), t('how4')]}
        open={classes.length === 0}
      />
    </div>
  );
}
