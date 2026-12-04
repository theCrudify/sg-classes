import { HowItWorks } from '@/components/ui/HowItWorks';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AlertTriangle, ArrowRight, CheckCircle2, Plus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { reportService } from '@/features/reports/reports.service';
import { getMe } from '@/lib/api/session';
import { formatHours } from '@/lib/format/money';
import { cn } from '@/components/ui/cn';

/** The admin's questions from the brief: hours left, unpaid invoices, is each class profitable. */
export default async function AdminDashboard() {
  const t = await getTranslations('admin.dashboard');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const [d, me] = await Promise.all([(await reportService()).dashboard(), getMe()]);
  const totals = d.classes.reduce(
    (s, c) => ({
      revenue: s.revenue + c.revenue,
      earned: s.earned + c.earnedMargin,
      prepaid: s.prepaid + Math.max(0, c.revenue - c.consumedValue),
    }),
    { revenue: 0, earned: 0, prepaid: 0 },
  );
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('greeting', { name: me?.fullName.split(' ')[0] ?? '' })}
        description={t('subtitle')}
        action={
          <Link href="/admin/classes/new" className={buttonClass('primary')}>
            <Plus />
            {t('newClass')}
          </Link>
        }
      />
      <HowItWorks title={t('howTitle')} steps={[t('how1'), t('how2'), t('how3'), t('how4')]} />
      <StatStrip className="mb-6">
        <Stat
          emphasis
          label={t('earnedLabel')}
          value={<Money amount={totals.earned} />}
          hint={t('earnedHint', {
            paid: new Intl.NumberFormat('id-ID').format(totals.revenue),
            prepaid: new Intl.NumberFormat('id-ID').format(totals.prepaid),
          })}
        />
        <Stat
          label={t('unpaid', { count: d.unpaidInvoices.count })}
          value={<Money amount={d.unpaidInvoices.total} />}
          href="/admin/invoices?filter=unpaid"
          hint={t('openInvoices')}
        />
        <Stat
          label={t('claims')}
          value={d.claimsToVerify}
          href="/admin/invoices?filter=claimed"
          hint={t('claimsHint')}
        />
        <Stat
          label={t('logbooks')}
          value={d.logbooksAwaitingReview}
          href="/admin/logbooks?status=submitted"
          hint={t('logbooksHint')}
        />
      </StatStrip>
      <div className="flex flex-col gap-6">
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold tracking-tight text-navy">{t('classes')}</h2>
            <Link
              href="/admin/classes"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
            >
              {t('allClasses')} <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <DataTable
            caption={t('classes')}
            pageSize={5}
            columns={[
              { label: t('class') },
              { label: t('revenue'), numeric: true },
              { label: t('tutorCost'), numeric: true },
              { label: t('earnedMargin'), numeric: true },
              { label: t('prepaid'), numeric: true },
            ]}
            rows={d.classes.map((c) => ({
              id: c.classId,
              values: [
                c.className,
                c.revenue,
                c.tutorCost + c.tutorCostAccrued,
                c.earnedMargin,
                c.revenue - c.consumedValue,
              ],
              cells: [
                <Link
                  key="n"
                  href={`/admin/classes/${c.classId}`}
                  className="font-medium whitespace-nowrap hover:underline"
                >
                  {c.className}
                </Link>,
                <Money key="r" amount={c.revenue} />,
                <span key="t" className="flex flex-col items-end">
                  <Money amount={c.tutorCost + c.tutorCostAccrued} />
                  {c.tutorCostAccrued > 0 && (
                    <span className="text-[11px] text-muted">
                      {t('awaiting', { amount: new Intl.NumberFormat('id-ID').format(c.tutorCostAccrued) })}
                    </span>
                  )}
                </span>,
                <span key="e" className={cn('font-semibold', c.earnedMargin < 0 && 'text-danger-strong')}>
                  <Money amount={c.earnedMargin} />
                </span>,
                <span key="p" className="text-muted">
                  <Money amount={Math.max(0, c.revenue - c.consumedValue)} />
                </span>,
              ],
            }))}
          />
          <p className="mt-2.5 text-xs leading-relaxed text-muted">{t('marginHelp')}</p>
        </section>
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold tracking-tight text-navy">{t('lowHoursTitle')}</h2>
          </div>
          <Card>
            <p className="mb-4 text-xs leading-relaxed text-muted">{t('lowHoursHint')}</p>
            {d.lowBalance.length === 0 ? (
              <div className="flex items-center gap-2 rounded-[var(--radius-control)] bg-success-soft px-3 py-2.5 text-xs font-medium text-success-strong ring-1 ring-inset ring-success/25">
                <CheckCircle2 className="size-4 shrink-0" />
                {t('noneLow')}
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-cloud">
                {d.lowBalance.map((s) => (
                  <li
                    key={`${s.studentId}-${s.classId}`}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <Link href={`/admin/students/${s.studentId}`} className="min-w-0 hover:underline">
                      <span className="block truncate text-sm font-medium text-navy">{s.studentName}</span>
                      <span className="block truncate text-xs text-muted">{s.className}</span>
                    </Link>
                    <span
                      className={cn(
                        'num inline-flex items-center gap-1 text-xs font-semibold',
                        s.balanceMinutes === 0 ? 'text-danger-strong' : 'text-navy',
                      )}
                    >
                      {s.balanceMinutes === 0 && <AlertTriangle className="size-3.5" />}
                      {tc('hours', { hours: formatHours(s.balanceMinutes, locale) })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </>
  );
}
