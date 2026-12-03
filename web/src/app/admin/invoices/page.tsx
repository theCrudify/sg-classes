import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { invoiceService, type InvoiceStatus } from '@/features/invoices/invoices.service';
import { InvoiceActions } from './InvoiceActions';

const FILTERS = ['all', 'unpaid', 'claimed', 'paid', 'void'] as const;
type Filter = (typeof FILTERS)[number];

export default async function AdminInvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; cursor?: string }>;
}) {
  const sp = await searchParams;
  const filter: Filter = (FILTERS as readonly string[]).includes(sp.filter ?? '')
    ? (sp.filter as Filter)
    : 'unpaid';
  const t = await getTranslations('admin.invoices');
  const query =
    filter === 'claimed'
      ? { status: 'unpaid' as InvoiceStatus, claimed: 'true' as const }
      : filter === 'all'
        ? {}
        : { status: filter as InvoiceStatus };
  const page = await (await invoiceService()).adminList({ ...query, cursor: sp.cursor });
  return (
    <>
      <PageHeader
        title={t('title')}
        filters={
          <nav aria-label={t('filter')} className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={`?filter=${f}`}
                aria-current={f === filter ? 'page' : undefined}
                className={cn(buttonClass('ghost', 'sm'), f === filter && 'border-gold bg-gold-soft')}
              >
                {t(`filters.${f}`)}
              </Link>
            ))}
          </nav>
        }
      />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('number')}</Th>
              <Th>{t('student')}</Th>
              <Th numeric>{t('amount')}</Th>
              <Th>{t('due')}</Th>
              <Th>{t('status')}</Th>
              <Th>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((i) => (
              <Tr key={i.id}>
                <Td>
                  <a
                    href={`/files/documents/invoice/${i.id}`}
                    className="num underline-offset-4 hover:underline"
                  >
                    {i.number}
                  </a>
                  <br />
                  <StatusBadge group="invoice_kinds" code={i.kind} />
                </Td>
                <Td>
                  {i.studentName}
                  <br />
                  <span className="text-muted">{i.className}</span>
                </Td>
                <Td numeric>
                  <Money amount={i.amount} />
                </Td>
                <Td>
                  <DateTimeWIB iso={i.dueAt} dateOnly />
                </Td>
                <Td>
                  <StatusBadge group="invoice_statuses" code={i.status} />
                  {i.claimRef && i.status === 'unpaid' && (
                    <p className="mt-1 text-xs">{t('claimedRef', { ref: i.claimRef })}</p>
                  )}
                  {i.paymentRef && <p className="mt-1 text-xs text-muted">{i.paymentRef}</p>}
                </Td>
                <Td>
                  <InvoiceActions
                    id={i.id}
                    number={i.number}
                    amount={i.amount}
                    hours={i.hours}
                    status={i.status}
                    claimRef={i.claimRef}
                  />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      {page.nextCursor && (
        <Link
          href={`?filter=${filter}&cursor=${page.nextCursor}`}
          className={`${buttonClass('ghost', 'sm')} mt-4`}
        >
          {t('more')}
        </Link>
      )}
    </>
  );
}
