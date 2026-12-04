import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PdfLink } from '@/components/ui/PdfLink';
import { DataTable } from '@/components/ui/DataTable';
import { getFeatures } from '@/features/meta/meta.service';
import { payoutService } from '@/features/payouts/payouts.service';
import { formatRupiah } from '@/lib/format/money';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';
import { currentMonthKey, formatMonth, shiftMonth } from '@/lib/format/time';
import { GenerateForm, MarkPaid } from './PayoutForms';

/** I2: one payout list per month; gross from approved earnings, net after withholding. */
export default async function AdminPayoutsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  if (!(await getFeatures()).payouts) notFound();
  const sp = await searchParams;
  const params = listParams<SortOf<'/admin/payouts'>>(sp);
  const month =
    typeof sp.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month)
      ? sp.month
      : shiftMonth(currentMonthKey(), -1);
  const t = await getTranslations('admin.payouts');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const page = await payoutService().then((s) => s.adminList({ ...params, month }));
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
        filters={<GenerateForm month={month} />}
      />
      {page.total === 0 && !params.q ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(page, params)}
          columns={[
            { label: t('tutor'), sortKey: 'tutor' },
            { label: t('lessons'), numeric: true, sortKey: 'lessons' },
            { label: t('gross'), numeric: true, sortKey: 'gross' },
            { label: t('withholding'), numeric: true, sortKey: 'withholding' },
            { label: t('net'), numeric: true, sortKey: 'net' },
            { label: t('status'), sortKey: 'status' },
            { label: t('actions') },
          ]}
          rows={page.items.map((p) => ({
            id: p.id,
            cells: [
              <span key="t" className="font-medium">
                {p.tutorName}
              </span>,
              p.lessons,
              <Money key="g" amount={p.gross} />,
              <span key="w">
                <Money amount={p.withholding} />
                <span className="block text-xs text-muted">
                  {p.withholdingRateBp === 0 ? t('notSet') : `${p.withholdingRateBp / 100}%`}
                </span>
              </span>,
              <span key="n" className="font-semibold">
                <Money amount={p.net} />
              </span>,
              <StatusBadge key="s" group="payout_statuses" code={p.status} />,
              <span key="x" className="flex flex-wrap items-center gap-2">
                <PdfLink
                  href={`/files/payslips/${p.id}`}
                  fileName={`payslip-${p.month}-${p.tutorName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`}
                  label={t('slip')}
                  printLabel={tc('print')}
                />
                {p.status === 'draft' && <MarkPaid id={p.id} name={p.tutorName} net={formatRupiah(p.net)} />}
              </span>,
            ],
          }))}
        />
      )}
    </>
  );
}
