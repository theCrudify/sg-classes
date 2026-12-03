import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Hourglass,
  Receipt,
  Wallet,
} from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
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
    (s, c) => ({ revenue: s.revenue + c.revenue, margin: s.margin + c.margin }),
    { revenue: 0, margin: 0 },
  );
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('greeting', { name: me?.fullName.split(' ')[0] ?? '' })}
        description={t('subtitle')}
        action={
          <Link href="/admin/classes/new" className={buttonClass('primary')}>
            <GraduationCap />
            {t('newClass')}
          </Link>
        }
      />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          emphasis
          icon={<Wallet />}
          label={t('margin')}
          value={<Money amount={totals.margin} />}
          hint={t('revenueHint', { revenue: new Intl.NumberFormat('id-ID').format(totals.revenue) })}
        />
        <Stat
          icon={<Receipt />}
          label={t('unpaid', { count: d.unpaidInvoices.count })}
          value={<Money amount={d.unpaidInvoices.total} />}
          href="/admin/invoices?filter=unpaid"
          hint={t('openInvoices')}
        />
        <Stat
          icon={<CheckCircle2 />}
          label={t('claims')}
          value={d.claimsToVerify}
          href="/admin/invoices?filter=claimed"
          hint={t('claimsHint')}
        />
        <Stat
          icon={<BookOpen />}
          label={t('logbooks')}
          value={d.logbooksAwaitingReview}
          href="/admin/logbooks?status=submitted"
          hint={t('logbooksHint')}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t('classes')}</h2>
            <Link
              href="/admin/classes"
              className="inline-flex items-center gap-1 text-sm font-semibold text-navy hover:underline"
            >
              {t('allClasses')} <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <Table caption={t('classes')}>
            <thead>
              <tr>
                <Th>{t('class')}</Th>
                <Th>{t('seats')}</Th>
                <Th numeric>{t('revenue')}</Th>
                <Th numeric>{t('margin')}</Th>
                <Th numeric>{t('earnedMargin')}</Th>
              </tr>
            </thead>
            <tbody>
              {d.classes.map((c) => (
                <Tr key={c.classId}>
                  <Td>
                    <Link href={`/admin/classes/${c.classId}`} className="font-semibold hover:underline">
                      {c.className}
                    </Link>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-cloud/70">
                        <div
                          className="h-full rounded-full bg-navy"
                          style={{
                            width: `${Math.min(100, (c.seatsTaken / Math.max(c.capacity, 1)) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="num text-xs text-muted">
                        {c.seatsTaken}/{c.capacity}
                      </span>
                    </div>
                  </Td>
                  <Td numeric>
                    <Money amount={c.revenue} />
                  </Td>
                  <Td numeric className={cn('font-semibold', c.margin < 0 && 'text-danger-strong')}>
                    <Money amount={c.margin} />
                  </Td>
                  <Td numeric className={cn(c.earnedMargin < 0 ? 'text-danger-strong' : 'text-muted')}>
                    <Money amount={c.earnedMargin} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <p className="mt-3 text-xs leading-relaxed text-muted">{t('marginHelp')}</p>
        </div>
        <Card>
          <CardTitle icon={<Hourglass />} description={t('lowHoursHint')}>
            {t('lowHoursTitle')}
          </CardTitle>
          {d.lowBalance.length === 0 ? (
            <div className="flex items-center gap-2 rounded-[var(--radius-card)] bg-success-soft px-3 py-2.5 text-sm text-success-strong">
              <CheckCircle2 className="size-4" />
              {t('noneLow')}
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-cloud/70">
              {d.lowBalance.map((s) => (
                <li
                  key={`${s.studentId}-${s.classId}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0"
                >
                  <Link href={`/admin/students/${s.studentId}`} className="min-w-0 hover:underline">
                    <span className="block truncate text-sm font-semibold">{s.studentName}</span>
                    <span className="block truncate text-xs text-muted">{s.className}</span>
                  </Link>
                  <span
                    className={cn(
                      'num inline-flex items-center gap-1 text-sm font-semibold',
                      s.balanceMinutes === 0 && 'text-danger-strong',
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
      </div>
    </>
  );
}
