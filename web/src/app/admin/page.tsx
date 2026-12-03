import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { reportService } from '@/features/reports/reports.service';
import { formatHours } from '@/lib/format/money';

/** The admin's questions from the brief: hours left, unpaid invoices, is each class profitable. */
export default async function AdminDashboard() {
  const t = await getTranslations('admin.dashboard');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const d = await (await reportService()).dashboard();
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={t('unpaid', { count: d.unpaidInvoices.count })}
          value={<Money amount={d.unpaidInvoices.total} />}
          href="/admin/invoices?filter=unpaid"
        />
        <Stat label={t('claims')} value={d.claimsToVerify} href="/admin/invoices?filter=claimed" />
        <Stat
          label={t('logbooks')}
          value={d.logbooksAwaitingReview}
          href="/admin/logbooks?status=submitted"
        />
        <Stat label={t('lowHours')} value={d.lowBalance.length} href="/admin/students" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>{t('classes')}</CardTitle>
          <Table caption={t('classes')}>
            <thead>
              <tr>
                <Th>{t('class')}</Th>
                <Th numeric>{t('seats')}</Th>
                <Th numeric>{t('revenue')}</Th>
                <Th numeric>{t('tutorCost')}</Th>
                <Th numeric>{t('margin')}</Th>
                <Th numeric>{t('earnedMargin')}</Th>
              </tr>
            </thead>
            <tbody>
              {d.classes.map((c) => (
                <Tr key={c.classId}>
                  <Td>
                    <Link href={`/admin/classes/${c.classId}`} className="font-medium hover:underline">
                      {c.className}
                    </Link>
                  </Td>
                  <Td numeric>
                    {c.seatsTaken} / {c.capacity}
                  </Td>
                  <Td numeric>
                    <Money amount={c.revenue} />
                  </Td>
                  <Td numeric>
                    <Money amount={c.tutorCost} />
                  </Td>
                  <Td numeric className={c.margin < 0 ? 'text-danger-strong' : ''}>
                    <Money amount={c.margin} />
                  </Td>
                  <Td numeric className={c.earnedMargin < 0 ? 'text-danger-strong' : ''}>
                    <Money amount={c.earnedMargin} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <p className="mt-3 text-xs text-muted">{t('marginHelp')}</p>
        </Card>
        <Card>
          <CardTitle>{t('lowHoursTitle')}</CardTitle>
          {d.lowBalance.length === 0 ? (
            <p className="text-sm text-muted">{t('noneLow')}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {d.lowBalance.map((s) => (
                <li key={`${s.studentId}-${s.classId}`} className="flex justify-between gap-2">
                  <Link href={`/admin/students/${s.studentId}`} className="hover:underline">
                    {s.studentName}
                    <span className="block text-xs text-muted">{s.className}</span>
                  </Link>
                  <span className="num">{tc('hours', { hours: formatHours(s.balanceMinutes, locale) })}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
