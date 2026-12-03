import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { Callout, Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { HoursBar } from '@/components/ui/HoursBar';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { enrollmentService } from '@/features/enrollments/enrollments.service';
import { invoiceService } from '@/features/invoices/invoices.service';
import { formatHours } from '@/lib/format/money';
import { getFeatures } from '@/features/meta/meta.service';
import { TopUpButton } from './TopUpButton';

export default async function StudentHome() {
  const t = await getTranslations('student.home');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const [classes, invoices, features] = await Promise.all([
    (await enrollmentService()).myClasses(),
    (await invoiceService()).studentList(),
    getFeatures(),
  ]);
  const unpaid = invoices.items.filter(
    (i) => i.status === 'unpaid' && !classes.some((c) => c.openInvoice?.id === i.id),
  );
  return (
    <>
      <PageHeader
        title={t('title')}
        action={
          <Link href="/student/catalog" className={buttonClass('accent')}>
            {t('findClass')}
          </Link>
        }
      />
      {unpaid.map((i) => (
        <div key={i.id} className="mb-4">
          <Callout>
            {t('pendingInvoice', { className: i.className })} <Money amount={i.amount} /> · {t('dueBy')}{' '}
            <DateTimeWIB iso={i.dueAt} />{' '}
            <Link href="/student/invoices" className="font-medium underline">
              {t('payNow')}
            </Link>
          </Callout>
        </div>
      ))}
      {classes.length === 0 ? (
        <EmptyState
          title={t('empty')}
          action={
            <Link href="/student/catalog" className={buttonClass('primary', 'sm')}>
              {t('findClass')}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {classes.map((c) => (
            <Card key={c.enrollmentId} className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">
                    <Link href={`/student/classes/${c.classId}`} className="hover:underline">
                      {c.className}
                    </Link>
                  </h2>
                  <p className="text-sm text-muted">{t('tutor', { name: c.tutorName })}</p>
                </div>
                <StatusBadge group="enrollment_statuses" code={c.status} />
              </div>
              <HoursBar
                minutes={c.balanceMinutes}
                ofMinutes={c.packageHours * 60}
                low={c.lowBalance}
                label={tc('hoursLeft', {
                  hours: formatHours(c.balanceMinutes, locale),
                  total: c.packageHours,
                })}
              />
              <p className="text-sm">
                {c.nextLessonAt ? (
                  <>
                    {t('nextLesson')} <DateTimeWIB iso={c.nextLessonAt} />
                  </>
                ) : (
                  <span className="text-muted">
                    {c.status === 'exhausted' ? t('topUpToSeeSchedule') : t('noUpcoming')}
                  </span>
                )}
              </p>
              {c.lowBalance && (
                <Callout tone="danger">{c.balanceMinutes === 0 ? t('outOfHours') : t('lowBalance')}</Callout>
              )}
              {features.packages &&
                c.packages.length > 0 &&
                (!c.openInvoice || c.openInvoice.kind === 'top_up') && (
                  <TopUpButton
                    enrollmentId={c.enrollmentId}
                    packages={c.packages.filter((p) => p.isActive)}
                  />
                )}
              {c.openInvoice && (
                <p className="text-sm">
                  {t('invoiceDue', { number: c.openInvoice.number })} <Money amount={c.openInvoice.amount} />{' '}
                  <Link href="/student/invoices" className="font-medium underline">
                    {t('payNow')}
                  </Link>
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
