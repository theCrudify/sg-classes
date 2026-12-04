import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { cn } from '@/components/ui/cn';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { invoiceService, type InvoiceStatus } from '@/features/invoices/invoices.service';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';
import { InvoiceActions } from './InvoiceActions';
import { PdfLink } from '@/components/ui/PdfLink';

const FILTERS = ['all', 'unpaid', 'claimed', 'paid', 'void'] as const;
type Filter = (typeof FILTERS)[number];

export default async function AdminInvoicesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const params = listParams<SortOf<'/admin/invoices'>>(sp);
  const filter: Filter = (FILTERS as readonly string[]).includes(String(sp.filter ?? ''))
    ? (sp.filter as Filter)
    : 'unpaid';
  const t = await getTranslations('admin.invoices');
  const tc = await getTranslations('common');
  const query =
    filter === 'claimed'
      ? { status: 'unpaid' as InvoiceStatus, claimed: 'true' as const }
      : filter === 'all'
        ? {}
        : { status: filter as InvoiceStatus };
  const page = await invoiceService().then((s) => s.adminList({ ...query, ...params }));
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        filters={
          <nav
            aria-label={t('filter')}
            className="inline-flex flex-wrap items-center gap-0.5 rounded-[var(--radius-control)] border border-cloud bg-canvas p-0.5"
          >
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={`?filter=${f}`}
                aria-current={f === filter ? 'page' : undefined}
                className={cn(
                  'rounded-[4px] px-3 py-1 text-xs font-medium transition-colors',
                  f === filter ? 'bg-white text-navy shadow-2xs' : 'text-muted hover:text-navy',
                )}
              >
                {t(`filters.${f}`)}
              </Link>
            ))}
          </nav>
        }
      />
      {page.total === 0 && !params.q ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(page, params)}
          columns={[
            { label: t('number'), sortKey: 'number' },
            { label: t('student'), sortKey: 'student' },
            { label: t('amount'), numeric: true, sortKey: 'amount' },
            { label: t('due'), sortKey: 'dueAt' },
            { label: t('status'), sortKey: 'status' },
            { label: t('actions') },
          ]}
          rows={page.items.map((i) => ({
            id: i.id,
            cells: [
              <span key="n">
                <span className="num font-medium">{i.number}</span>
                <br />
                <StatusBadge group="invoice_kinds" code={i.kind} />
              </span>,
              <span key="s">
                {i.studentName}
                <br />
                <span className="text-muted">{i.className}</span>
              </span>,
              <Money key="a" amount={i.amount} />,
              <DateTimeWIB key="d" iso={i.dueAt} dateOnly />,
              <span key="st">
                <StatusBadge group="invoice_statuses" code={i.status} />
                {i.claimRef && i.status === 'unpaid' && (
                  <span className="mt-1 block text-xs">{t('claimedRef', { ref: i.claimRef })}</span>
                )}
                {i.paymentRef && <span className="mt-1 block text-xs text-muted">{i.paymentRef}</span>}
              </span>,
              <span key="x" className="flex flex-wrap items-center gap-2">
                <PdfLink
                  href={`/files/documents/invoice/${i.id}`}
                  fileName={`invoice-${i.number}.pdf`}
                  label={t('invoicePdf')}
                  printLabel={tc('print')}
                />
                {i.status === 'paid' && (
                  <PdfLink
                    href={`/files/documents/receipt/${i.id}`}
                    fileName={`receipt-${i.number}.pdf`}
                    label={t('receiptPdf')}
                    printLabel={tc('print')}
                  />
                )}
                <InvoiceActions
                  id={i.id}
                  number={i.number}
                  amount={i.amount}
                  hours={i.hours}
                  status={i.status}
                  claimRef={i.claimRef}
                />
              </span>,
            ],
          }))}
        />
      )}
    </>
  );
}
