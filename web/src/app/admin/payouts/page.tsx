import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler, getFeatures } from '@/features/meta/meta.service';
import { payoutService } from '@/features/payouts/payouts.service';
import { formatRupiah } from '@/lib/format/money';
import { currentMonthKey, formatMonth, shiftMonth } from '@/lib/format/time';
import { GenerateForm, MarkPaid } from './PayoutForms';

/** I2: one payout list per month; gross from approved earnings, net after withholding. */
export default async function AdminPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  if (!(await getFeatures()).payouts) notFound();
  const sp = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? '')
    ? sp.month!
    : shiftMonth(currentMonthKey(), -1);
  const t = await getTranslations('admin.payouts');
  const locale = await getLocale();
  const [{ items }, label] = await Promise.all([
    payoutService().then((s) => s.adminList(month)),
    codeLabeler(locale),
  ]);
  return (
    <>
      <PageHeader
        title={`${t('title')} · ${formatMonth(month, locale)}`}
        filters={<GenerateForm month={month} />}
      />
      {items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('tutor') },
            { label: t('lessons'), numeric: true },
            { label: t('gross'), numeric: true },
            { label: t('withholding'), numeric: true },
            { label: t('net'), numeric: true },
            { label: t('status') },
            { label: t('actions'), sortable: false },
          ]}
          rows={items.map((p) => ({
            id: p.id,
            values: [
              p.tutorName,
              p.lessons,
              p.gross,
              p.withholding,
              p.net,
              label('payout_statuses', p.status),
              null,
            ],
            cells: [
              p.tutorName,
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
              <span key="x" className="flex flex-wrap gap-2">
                <a href={`/files/payslips/${p.id}`} className="text-sm underline">
                  {t('slip')}
                </a>
                {p.status === 'draft' && <MarkPaid id={p.id} name={p.tutorName} net={formatRupiah(p.net)} />}
              </span>,
            ],
          }))}
        />
      )}
    </>
  );
}
