import { HowItWorks } from '@/components/ui/HowItWorks';
import { TodoList } from '@/components/ui/TodoList';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { AlertTriangle, ArrowRight, CheckCircle2, Plus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TutorPay } from '@/features/reports/components/TutorPay';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { reportService } from '@/features/reports/reports.service';
import { getMe } from '@/lib/api/session';
import { formatHours } from '@/lib/format/money';
import { cn } from '@/components/ui/cn';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

/** The admin's questions from the brief: hours left, unpaid invoices, is each class profitable. */
export default async function AdminDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/admin/reports/profitability'>>(await searchParams);
  const query = { ...params, limit: params.limit ?? 5 };
  const t = await getTranslations('admin.dashboard');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const reports = await reportService();
  const [d, classes, me] = await Promise.all([reports.dashboard(), reports.profitability(query), getMe()]);
  const { totals } = d;
  const todos = [
    d.claimsToVerify > 0 && {
      key: 'claims',
      text: t('todoClaims', { count: d.claimsToVerify }),
      hint: t('claimsHint'),
      href: '/admin/invoices?filter=claimed',
      action: t('check'),
      urgent: true,
    },
    d.logbooksAwaitingReview > 0 && {
      key: 'logbooks',
      text: t('todoLogbooks', { count: d.logbooksAwaitingReview }),
      hint: t('logbooksHint'),
      href: '/admin/logbooks?status=submitted',
      action: t('check'),
      urgent: true,
    },
    d.unpaidInvoices.count > 0 && {
      key: 'unpaid',
      text: t('unpaid', { count: d.unpaidInvoices.count }),
      hint: t('todoUnpaidHint', { amount: new Intl.NumberFormat('id-ID').format(d.unpaidInvoices.total) }),
      href: '/admin/invoices?filter=unpaid',
      action: t('view'),
    },
  ].filter((x) => x !== false);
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
      <TodoList title={t('todoTitle')} done={t('allDone')} items={todos} />
      <StatStrip className="mb-6">
        <Stat label={t('revenue')} value={<Money amount={totals.revenue} />} hint={t('revenueHint')} />
        <Stat label={t('prepaid')} value={<Money amount={totals.prepaid} />} hint={t('prepaidHint')} />
        <Stat
          emphasis
          label={t('earnedLabel')}
          value={<Money amount={totals.earnedMargin} />}
          hint={t('earnedHint')}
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
            server={serverList(classes, query)}
            columns={[
              { label: t('class'), sortKey: 'className' },
              { label: t('revenue'), numeric: true, sortKey: 'revenue' },
              { label: t('tutorCost'), numeric: true, sortKey: 'tutorCost' },
              { label: t('earnedMargin'), numeric: true, sortKey: 'earnedMargin' },
              { label: t('prepaid'), numeric: true, sortKey: 'prepaid' },
            ]}
            rows={classes.items.map((c) => ({
              id: c.classId,
              cells: [
                <Link
                  key="n"
                  href={`/admin/classes/${c.classId}`}
                  className="font-medium whitespace-nowrap hover:underline"
                >
                  {c.className}
                </Link>,
                <Money key="r" amount={c.revenue} />,
                <TutorPay key="t" approved={c.tutorCost} awaiting={c.tutorCostAccrued} />,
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
      <div className="mt-6">
        <HowItWorks title={t('howTitle')} steps={[t('how1'), t('how2'), t('how3'), t('how4')]} />
      </div>
    </>
  );
}
