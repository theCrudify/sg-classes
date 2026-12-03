import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Badge, type Tone } from '@/components/ui/Badge';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { formatRupiah } from '@/lib/format/money';
import { EmptyState, PageHeader, Stat } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { earningsService } from '@/features/earnings/earnings.service';
import { currentMonthKey, formatMonth, shiftMonth } from '@/lib/format/time';
import { getFeatures } from '@/features/meta/meta.service';
import { payoutService } from '@/features/payouts/payouts.service';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card, CardTitle } from '@/components/ui/Card';

const TONES: Record<string, Tone> = {
  upcoming: 'muted',
  awaiting_entry: 'danger',
  awaiting_approval: 'accent',
  approved: 'success',
};

/** I2: what the tutor will be paid, per lesson and in total — no more asking the admin. */
export default async function TutorEarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const sp = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? '') ? sp.month! : currentMonthKey();
  const t = await getTranslations('tutor.earnings');
  const locale = await getLocale();
  const s = await (await earningsService()).statement(month);
  const payouts = (await getFeatures()).payouts ? (await (await payoutService()).tutorList()).items : [];
  return (
    <>
      <PageHeader
        title={t('title')}
        filters={
          <nav className="flex items-center gap-3 text-sm">
            <Link href={`?month=${shiftMonth(month, -1)}`} className="underline">
              ←
            </Link>
            <span className="font-medium">{formatMonth(month, locale)}</span>
            <Link href={`?month=${shiftMonth(month, 1)}`} className="underline">
              →
            </Link>
          </nav>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label={t('approved')} value={<Money amount={s.monthApproved} />} />
        <Stat label={t('pending')} value={<Money amount={s.monthPending} />} />
        <Stat label={t('allTime')} value={<Money amount={s.allTimeApproved} />} />
      </div>
      {s.lines.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('lesson')}</Th>
              <Th>{t('class')}</Th>
              <Th numeric>{t('minutes')}</Th>
              <Th numeric>{t('rate')}</Th>
              <Th numeric>{t('amount')}</Th>
              <Th>{t('status')}</Th>
            </tr>
          </thead>
          <tbody>
            {s.lines.map((l) => (
              <Tr key={l.lessonId}>
                <Td>
                  <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                </Td>
                <Td>{l.className}</Td>
                <Td numeric>{l.minutes}</Td>
                <Td numeric>
                  <Money amount={l.rate} />
                </Td>
                <Td numeric>
                  <Money amount={l.amount} />
                </Td>
                <Td>
                  <Badge tone={TONES[l.status]}>{t(`statuses.${l.status}`)}</Badge>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      {payouts.length > 0 && (
        <Card className="mt-6">
          <CardTitle>{t('payouts')}</CardTitle>
          <ul className="flex flex-col gap-2 text-sm">
            {payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{formatMonth(p.month, locale)}</span>
                <span className="num">
                  {t('payoutLine', { gross: formatRupiah(p.gross), withheld: formatRupiah(p.withholding) })}{' '}
                  <strong>
                    <Money amount={p.net} />
                  </strong>
                </span>
                <StatusBadge group="payout_statuses" code={p.status} />
                <a href={`/files/payslips/${p.id}`} className="underline">
                  {t('slip')}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
