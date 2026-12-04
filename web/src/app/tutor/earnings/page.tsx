import { taughtPending } from '@/features/earnings/pending';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, type Tone } from '@/components/ui/Badge';
import { buttonClass } from '@/components/ui/Button';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { formatRupiah } from '@/lib/format/money';
import { EmptyState, PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { earningsService } from '@/features/earnings/earnings.service';
import { currentMonthKey, formatMonth, shiftMonth } from '@/lib/format/time';
import { getFeatures } from '@/features/meta/meta.service';
import { payoutService } from '@/features/payouts/payouts.service';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Card, CardTitle } from '@/components/ui/Card';
import { PdfLink } from '@/components/ui/PdfLink';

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
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const s = await (await earningsService()).statement(month);
  const payouts = (await getFeatures()).payouts ? (await (await payoutService()).tutorList()).items : [];
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        action={
          <nav className="flex items-center gap-1.5">
            <Link
              href={`?month=${shiftMonth(month, -1)}`}
              aria-label={formatMonth(shiftMonth(month, -1), locale)}
              className={buttonClass('ghost', 'sm')}
            >
              <ChevronLeft />
            </Link>
            <span className="min-w-32 text-center text-sm font-semibold text-navy">
              {formatMonth(month, locale)}
            </span>
            <Link
              href={`?month=${shiftMonth(month, 1)}`}
              aria-label={formatMonth(shiftMonth(month, 1), locale)}
              className={buttonClass('ghost', 'sm')}
            >
              <ChevronRight />
            </Link>
          </nav>
        }
      />
      <StatStrip className="mb-6">
        <Stat emphasis label={t('approved')} value={<Money amount={s.monthApproved} />} />
        <Stat label={t('pending')} value={<Money amount={taughtPending(s.lines)} />} />
        <Stat label={t('allTime')} value={<Money amount={s.allTimeApproved} />} />
      </StatStrip>
      {s.lines.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('lesson') },
            { label: t('class') },
            { label: t('minutes'), numeric: true },
            { label: t('rate'), numeric: true },
            { label: t('amount'), numeric: true },
            { label: t('status') },
          ]}
          rows={s.lines.map((l) => ({
            id: l.lessonId,
            values: [l.startsAt, l.className, l.minutes, l.rate, l.amount, t(`statuses.${l.status}`)],
            cells: [
              <DateTimeWIB key="w" iso={l.startsAt} endIso={l.endsAt} />,
              l.className,
              l.minutes,
              <Money key="r" amount={l.rate} />,
              <Money key="a" amount={l.amount} />,
              <Badge key="s" tone={TONES[l.status]}>
                {t(`statuses.${l.status}`)}
              </Badge>,
            ],
          }))}
        />
      )}
      {payouts.length > 0 && (
        <Card className="mt-6">
          <CardTitle>{t('payouts')}</CardTitle>
          <ul className="flex flex-col divide-y divide-cloud text-sm">
            {payouts.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span className="font-medium text-navy">{formatMonth(p.month, locale)}</span>
                <span className="num text-xs text-muted">
                  {t('payoutLine', { gross: formatRupiah(p.gross), withheld: formatRupiah(p.withholding) })} ·{' '}
                  <strong className="text-sm text-navy">
                    <Money amount={p.net} />
                  </strong>
                </span>
                <div className="flex items-center gap-2">
                  <StatusBadge group="payout_statuses" code={p.status} />
                  <PdfLink
                    href={`/files/payslips/${p.id}`}
                    fileName={`payslip-${p.month}.pdf`}
                    label={t('slip')}
                    printLabel={tc('print')}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
