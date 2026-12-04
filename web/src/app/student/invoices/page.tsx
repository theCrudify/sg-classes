import { formatRupiah } from '@/lib/format/money';
import { getTranslations } from 'next-intl/server';
import { Banknote, Receipt, WalletCards } from 'lucide-react';
import { PdfLink } from '@/components/ui/PdfLink';
import { Callout, Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { invoiceService } from '@/features/invoices/invoices.service';
import { ClaimForm } from './ClaimForm';
import { getFeatures } from '@/features/meta/meta.service';
import { refundService } from '@/features/refunds/refunds.service';

export default async function StudentInvoicesPage() {
  const t = await getTranslations('student.invoices');
  const tc = await getTranslations('common');
  const invoices = await invoiceService();
  const [page, features, credit] = await Promise.all([
    invoices.studentList(),
    getFeatures(),
    invoices.credit(),
  ]);
  const refunds = features.refunds ? (await (await refundService()).studentList()).items : [];
  return (
    <>
      <PageHeader title={t('title')} />
      {credit > 0 && (
        <div className="mb-4">
          <Callout icon={<WalletCards />}>
            {t('creditBalance')} <Money amount={credit} className="font-semibold" />
          </Callout>
        </div>
      )}
      {page.items.length === 0 ? (
        <EmptyState icon={<Receipt />} title={t('empty')} />
      ) : (
        <ul className="flex flex-col gap-4">
          {page.items.map((i) => (
            <li key={i.id}>
              <Card className="flex flex-col overflow-hidden p-0">
                <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="num text-xs font-semibold tracking-wide text-muted">{i.number}</span>
                      <StatusBadge group="invoice_kinds" code={i.kind} />
                    </div>
                    <h2 className="mt-1 text-base font-semibold tracking-tight text-navy">{i.className}</h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {t('line', { hours: i.hours })} · <Money amount={i.rate} />
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Money amount={i.amount} className="text-xl font-semibold tracking-tight text-navy" />
                    {i.creditApplied > 0 && (
                      <span className="num text-xs text-muted">
                        {t('creditApplied')} <Money amount={i.creditApplied} /> · {t('amountDue')}{' '}
                        <Money amount={i.amountDue} />
                      </span>
                    )}
                    <StatusBadge group="invoice_statuses" code={i.status} />
                  </div>
                </div>
                {i.status === 'unpaid' && (
                  <div className="flex flex-col gap-3 border-t border-cloud/75 px-5 py-4">
                    <p className="text-xs font-medium text-muted">
                      {t('dueBy')} <DateTimeWIB iso={i.dueAt} />
                    </p>
                    <Callout icon={<Banknote />}>
                      <p className="font-semibold">{t('simulationTitle')}</p>
                      <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                        <li>{t('pay1', { amount: formatRupiah(i.amountDue), number: i.number })}</li>
                        <li>{t('pay2')}</li>
                        <li>{t('pay3')}</li>
                      </ol>
                      <p className="mt-1.5 text-xs text-muted">{t('demo')}</p>
                    </Callout>
                    {i.claimedAt ? (
                      <p className="text-xs text-muted">
                        {t('claimedOn')} <DateTimeWIB iso={i.claimedAt} /> ·{' '}
                        <span className="font-medium text-navy">{i.claimRef}</span>
                      </p>
                    ) : (
                      <ClaimForm id={i.id} />
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cloud bg-canvas/45 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <PdfLink
                      href={`/files/documents/invoice/${i.id}`}
                      fileName={`invoice-${i.number}.pdf`}
                      label={t('downloadInvoice')}
                      printLabel={tc('print')}
                    />
                    {i.status === 'paid' && (
                      <PdfLink
                        href={`/files/documents/receipt/${i.id}`}
                        fileName={`receipt-${i.number}.pdf`}
                        label={t('downloadReceipt')}
                        printLabel={tc('print')}
                      />
                    )}
                  </div>
                  {i.paidAt && (
                    <p className="text-xs text-muted">
                      {t('paidOn')} <DateTimeWIB iso={i.paidAt} />
                    </p>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {refunds.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-base font-semibold">{t('creditNotes')}</h2>
          <ul className="flex flex-col gap-3">
            {refunds.map((r) => (
              <li key={r.id}>
                <Card className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="num text-sm text-muted">{r.number}</p>
                    <p className="font-semibold">{r.className}</p>
                    <p className="text-sm">{t('refundLine', { hours: r.minutes / 60 })}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Money amount={r.amount} className="text-lg font-semibold" />
                    <StatusBadge group="refund_statuses" code={r.status} />
                    <PdfLink
                      href={`/files/documents/credit-note/${r.id}`}
                      fileName={`credit-note-${r.number}.pdf`}
                      label={t('downloadCreditNote')}
                      printLabel={tc('print')}
                    />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
