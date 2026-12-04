import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { getFeatures } from '@/features/meta/meta.service';
import { refundService } from '@/features/refunds/refunds.service';
import { formatRupiah } from '@/lib/format/money';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';
import { RefundPaid } from './RefundPaid';

export default async function AdminRefundsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  if (!(await getFeatures()).refunds) notFound();
  const params = listParams<SortOf<'/admin/refunds'>>(await searchParams);
  const t = await getTranslations('admin.refunds');
  const page = await refundService().then((s) => s.adminList(params));
  return (
    <>
      <PageHeader title={t('title')} />
      {page.total === 0 && !params.q ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(page, params)}
          columns={[
            { label: t('number'), sortKey: 'number' },
            { label: t('student'), sortKey: 'student' },
            { label: t('hours'), numeric: true, sortKey: 'hours' },
            { label: t('amount'), numeric: true, sortKey: 'amount' },
            { label: t('status'), sortKey: 'status' },
            { label: t('actions') },
          ]}
          rows={page.items.map((r) => ({
            id: r.id,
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
