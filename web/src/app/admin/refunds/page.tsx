import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler, getFeatures } from '@/features/meta/meta.service';
import { refundService } from '@/features/refunds/refunds.service';
import { formatRupiah } from '@/lib/format/money';
import { RefundPaid } from './RefundPaid';

export default async function AdminRefundsPage() {
  if (!(await getFeatures()).refunds) notFound();
  const t = await getTranslations('admin.refunds');
  const [page, label] = await Promise.all([
    refundService().then((s) => s.adminList()),
    getLocale().then(codeLabeler),
  ]);
  return (
    <>
      <PageHeader title={t('title')} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('number') },
            { label: t('student') },
            { label: t('hours'), numeric: true },
            { label: t('amount'), numeric: true },
            { label: t('status') },
            { label: t('actions'), sortable: false },
          ]}
          rows={page.items.map((r) => ({
            id: r.id,
            values: [
              r.number,
              `${r.studentName} ${r.className} ${r.reason}`,
              r.minutes / 60,
              r.amount,
              [label('refund_statuses', r.status), r.paymentRef].filter(Boolean).join(' '),
              null,
            ],
            cells: [
              <span key="n">
                <span className="num">{r.number}</span>
                <span className="block text-xs text-muted">
                  <DateTimeWIB iso={r.createdAt} dateOnly />
                </span>
              </span>,
              <span key="s">
                {r.studentName}
                <span className="block text-xs text-muted">
                  {r.className} · {r.reason}
                </span>
              </span>,
              r.minutes / 60,
              <Money key="a" amount={r.amount} />,
              <span key="st">
                <StatusBadge group="refund_statuses" code={r.status} />
                {r.paymentRef && <span className="block text-xs text-muted">{r.paymentRef}</span>}
              </span>,
              r.status === 'pending' ? (
                <RefundPaid key="x" id={r.id} number={r.number} amount={formatRupiah(r.amount)} />
              ) : null,
            ],
          }))}
        />
      )}
    </>
  );
}
