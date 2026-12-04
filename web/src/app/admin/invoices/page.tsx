import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler } from '@/features/meta/meta.service';
import { invoiceService, type InvoiceStatus } from '@/features/invoices/invoices.service';
import { InvoiceActions } from './InvoiceActions';
import { PdfLink } from '@/components/ui/PdfLink';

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
  const tc = await getTranslations('common');
  const query =
    filter === 'claimed'
      ? { status: 'unpaid' as InvoiceStatus, claimed: 'true' as const }
      : filter === 'all'
        ? {}
        : { status: filter as InvoiceStatus };
  const [page, label] = await Promise.all([
    invoiceService().then((s) => s.adminList({ ...query, cursor: sp.cursor })),
    getLocale().then(codeLabeler),
  ]);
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
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('number') },
            { label: t('student') },
            { label: t('amount'), numeric: true },
            { label: t('due') },
            { label: t('status') },
            { label: t('actions'), sortable: false },
          ]}
          rows={page.items.map((i) => ({
            id: i.id,
            values: [
              `${i.number} ${label('invoice_kinds', i.kind)}`,
              `${i.studentName} ${i.className}`,
              i.amount,
              i.dueAt,
              [label('invoice_statuses', i.status), i.claimRef, i.paymentRef].filter(Boolean).join(' '),
              null,
            ],
            cells: [
              <span key="n">
                <a
                  href={`/files/documents/invoice/${i.id}`}
                  className="num underline-offset-4 hover:underline"
                >
                  {i.number}
                </a>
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
                  label={t('invoicePdf')}
                  downloadLabel={tc('download')}
                />
                {i.status === 'paid' && (
                  <PdfLink
                    href={`/files/documents/receipt/${i.id}`}
                    label={t('receiptPdf')}
                    downloadLabel={tc('download')}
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
