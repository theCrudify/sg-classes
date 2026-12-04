import type { ReactNode } from 'react';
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
import { currentMonthKey, formatDate, formatMonth, shiftMonth } from '@/lib/format/time';
import { getFeatures } from '@/features/meta/meta.service';
import { payoutService } from '@/features/payouts/payouts.service';
import { PdfLink } from '@/components/ui/PdfLink';
import { cn } from '@/components/ui/cn';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

const TONES: Record<string, Tone> = {
  upcoming: 'muted',
  awaiting_entry: 'danger',
  awaiting_approval: 'accent',
  approved: 'success',
};

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className="text-[15px] font-semibold tracking-tight text-navy">{title}</h2>
      {description && <p className="mt-1 mb-3 text-xs leading-relaxed text-muted">{description}</p>}
      {children}
    </section>
  );
}

/** I2: two tabs — one month in the order money moves (scheduled, waiting, approved, transferred), and every payout so far. */
export default async function TutorEarningsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const month =
    typeof sp.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : currentMonthKey();
  const t = await getTranslations('tutor.earnings');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const earnings = await earningsService();
  const s = await earnings.statement(month);
  const payoutsOn = (await getFeatures()).payouts;
  const tab = payoutsOn && sp.tab === 'payouts' ? 'payouts' : 'month';
  // Only the active tab's table is fetched; the "transferred" stat needs this month's payout alone.
  const lineParams = listParams<SortOf<'/tutor/earnings/lines'>>(sp);
  const payoutParams = listParams<SortOf<'/tutor/payouts'>>(sp);
  const [lines, payouts, monthPayout] = await Promise.all([
    tab === 'month' ? earnings.lines({ ...lineParams, month }) : null,
    tab === 'payouts' ? payoutService().then((p) => p.tutorList(payoutParams)) : null,
    tab === 'month' && payoutsOn ? payoutService().then((p) => p.tutorList({ month, limit: 1 })) : null,
  ]);
  const payout = monthPayout?.items[0];

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        filters={
          payoutsOn && (
            <nav
              aria-label={t('title')}
              className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border border-cloud bg-canvas p-0.5"
            >
              {(['month', 'payouts'] as const).map((k) => (
                <Link
                  key={k}
                  href={k === 'month' ? `?month=${month}` : '?tab=payouts'}
                  aria-current={k === tab ? 'page' : undefined}
                  className={cn(
                    'rounded-[4px] px-3 py-1 text-xs font-medium transition-colors',
                    k === tab ? 'bg-white text-navy shadow-2xs' : 'text-muted hover:text-navy',
                  )}
                >
                  {t(`tabs.${k}`)}
                </Link>
              ))}
            </nav>
          )
        }
        action={
          tab === 'month' && (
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
          )
        }
      />

      {tab === 'month' && (
        <>
          <StatStrip>
            <Stat
              label={t('sum.upcoming')}
              value={<Money amount={s.monthUpcoming} />}
              hint={t('sum.upcomingHint', { n: s.upcomingLessons })}
            />
            <Stat
              label={t('sum.pending')}
              value={<Money amount={s.monthTaughtPending} />}
              hint={
                s.awaitingEntryLessons > 0
                  ? t('sum.pendingEntryHint', { n: s.awaitingEntryLessons })
                  : t('sum.pendingHint')
              }
            />
            <Stat
              emphasis
              label={t('sum.approved')}
              value={<Money amount={s.monthApproved} />}
              hint={t('sum.approvedHint')}
            />
            {payoutsOn && (
              <Stat
                label={t('sum.paid')}
                value={payout ? <Money amount={payout.net} /> : '—'}
                hint={
                  !payout
                    ? t('sum.paidNone')
                    : payout.paidAt
                      ? t('sum.paidOn', { date: formatDate(payout.paidAt, locale) })
                      : t('sum.paidProcessing')
                }
              />
            )}
          </StatStrip>

          <Section
            title={t('lessonsTitle', { month: formatMonth(month, locale) })}
            description={t('lessonsHint')}
          >
            {!lines || (lines.total === 0 && !lineParams.q) ? (
              <EmptyState title={t('empty')} />
            ) : (
              <DataTable
                caption={t('lessonsTitle', { month: formatMonth(month, locale) })}
                server={serverList(lines, lineParams)}
                columns={[
                  { label: t('date'), sortKey: 'startsAt' },
                  { label: t('class'), sortKey: 'className' },
                  { label: t('calc'), numeric: true, sortKey: 'minutes' },
                  { label: t('amount'), numeric: true, sortKey: 'amount' },
                  { label: t('status'), sortKey: 'status' },
                ]}
                rows={lines.items.map((l) => ({
                  id: l.lessonId,
                  cells: [
                    <DateTimeWIB key="w" iso={l.startsAt} endIso={l.endsAt} />,
                    l.className,
                    <span key="c" className="text-muted">
                      {t('calcLine', { minutes: l.minutes, rate: formatRupiah(l.rate) })}
                    </span>,
                    <span key="a" className="font-semibold">
                      <Money amount={l.amount} />
                    </span>,
                    <Badge key="s" tone={TONES[l.status]}>
                      {t(`statuses.${l.status}`)}
                    </Badge>,
                  ],
                }))}
              />
            )}
          </Section>
        </>
      )}

      {tab === 'payouts' && (
        <section>
          <p className="mb-3 text-xs leading-relaxed text-muted">
            {t('payoutsHint', { total: formatRupiah(s.allTimeApproved) })}
          </p>
          {!payouts || (payouts.total === 0 && !payoutParams.q) ? (
            <EmptyState title={t('payoutsEmpty')} />
          ) : (
            <DataTable
              caption={t('payouts')}
              server={serverList(payouts, payoutParams)}
              columns={[
                { label: t('month'), sortKey: 'month' },
                { label: t('lessons'), numeric: true, sortKey: 'lessons' },
                { label: t('gross'), numeric: true, sortKey: 'gross' },
                { label: t('tax'), numeric: true, sortKey: 'withholding' },
                { label: t('net'), numeric: true, sortKey: 'net' },
                { label: t('status'), sortKey: 'status' },
                { label: t('slip') },
              ]}
              rows={payouts.items.map((p) => ({
                id: p.id,
                cells: [
                  <Link
                    key="m"
                    href={`?month=${p.month}`}
                    className="font-medium text-navy underline-offset-2 hover:underline"
                  >
                    {formatMonth(p.month, locale)}
                  </Link>,
                  p.lessons,
                  <Money key="g" amount={p.gross} />,
                  <span key="w" className="text-muted">
                    − <Money amount={p.withholding} />
                  </span>,
                  <span key="n" className="font-semibold">
                    <Money amount={p.net} />
                  </span>,
                  p.paidAt ? (
                    <span key="s">
                      <Badge tone="success">{t('paidStatus')}</Badge>
                      <span className="mt-1 block text-xs text-muted">
                        {formatDate(p.paidAt, locale)}
                        {p.paymentRef && ` · ${t('ref')} ${p.paymentRef}`}
                      </span>
                    </span>
                  ) : (
                    <Badge key="s" tone="accent">
                      {t('processingStatus')}
                    </Badge>
                  ),
                  <PdfLink
                    key="x"
                    href={`/files/payslips/${p.id}`}
                    fileName={`payslip-${p.month}.pdf`}
                    label="PDF"
                    printLabel={tc('print')}
                  />,
                ],
              }))}
            />
          )}
        </section>
      )}
    </>
  );
}
