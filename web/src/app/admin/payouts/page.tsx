import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { getFeatures } from '@/features/meta/meta.service';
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
  const { items } = await (await payoutService()).adminList(month);
  return (
    <>
      <PageHeader
        title={`${t('title')} · ${formatMonth(month, locale)}`}
        filters={<GenerateForm month={month} />}
      />
      {items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('tutor')}</Th>
              <Th numeric>{t('lessons')}</Th>
              <Th numeric>{t('gross')}</Th>
              <Th numeric>{t('withholding')}</Th>
              <Th numeric>{t('net')}</Th>
              <Th>{t('status')}</Th>
              <Th>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <Tr key={p.id}>
                <Td>{p.tutorName}</Td>
                <Td numeric>{p.lessons}</Td>
                <Td numeric>
                  <Money amount={p.gross} />
                </Td>
                <Td numeric>
                  <Money amount={p.withholding} />
                  <span className="block text-xs text-muted">
                    {p.withholdingRateBp === 0 ? t('notSet') : `${p.withholdingRateBp / 100}%`}
                  </span>
                </Td>
                <Td numeric className="font-semibold">
                  <Money amount={p.net} />
                </Td>
                <Td>
                  <StatusBadge group="payout_statuses" code={p.status} />
                </Td>
                <Td className="flex flex-wrap gap-2">
                  <a href={`/files/payslips/${p.id}`} className="text-sm underline">
                    {t('slip')}
                  </a>
                  {p.status === 'draft' && (
                    <MarkPaid id={p.id} name={p.tutorName} net={formatRupiah(p.net)} />
                  )}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
