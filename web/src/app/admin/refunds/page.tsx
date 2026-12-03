import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { getFeatures } from '@/features/meta/meta.service';
import { refundService } from '@/features/refunds/refunds.service';
import { formatRupiah } from '@/lib/format/money';
import { RefundPaid } from './RefundPaid';

export default async function AdminRefundsPage() {
  if (!(await getFeatures()).refunds) notFound();
  const t = await getTranslations('admin.refunds');
  const page = await (await refundService()).adminList();
  return (
    <>
      <PageHeader title={t('title')} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('number')}</Th>
              <Th>{t('student')}</Th>
              <Th numeric>{t('hours')}</Th>
              <Th numeric>{t('amount')}</Th>
              <Th>{t('status')}</Th>
              <Th>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((r) => (
              <Tr key={r.id}>
                <Td>
                  <span className="num">{r.number}</span>
                  <span className="block text-xs text-muted">
                    <DateTimeWIB iso={r.createdAt} dateOnly />
                  </span>
                </Td>
                <Td>
                  {r.studentName}
                  <span className="block text-xs text-muted">
                    {r.className} · {r.reason}
                  </span>
                </Td>
                <Td numeric>{r.minutes / 60}</Td>
                <Td numeric>
                  <Money amount={r.amount} />
                </Td>
                <Td>
                  <StatusBadge group="refund_statuses" code={r.status} />
                  {r.paymentRef && <span className="block text-xs text-muted">{r.paymentRef}</span>}
                </Td>
                <Td>
                  {r.status === 'pending' && (
                    <RefundPaid id={r.id} number={r.number} amount={formatRupiah(r.amount)} />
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
