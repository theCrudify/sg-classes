import { getTranslations } from 'next-intl/server';
import { Callout, Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { invoiceService } from '@/features/invoices/invoices.service';
import { ClaimForm } from './ClaimForm';

export default async function StudentInvoicesPage() {
  const t = await getTranslations('student.invoices');
  const page = await (await invoiceService()).studentList();
  return (
    <>
      <PageHeader title={t('title')} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <ul className="flex flex-col gap-4">
          {page.items.map((i) => (
            <li key={i.id}>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="num text-sm text-muted">{i.number}</p>
                    <h2 className="font-semibold">{i.className}</h2>
                    <p className="text-sm">
                      <StatusBadge group="invoice_kinds" code={i.kind} /> · {t('line', { hours: i.hours })}{' '}
                      <Money amount={i.rate} />
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Money amount={i.amount} className="text-xl font-semibold" />
                    <StatusBadge group="invoice_statuses" code={i.status} />
                  </div>
                </div>
                {i.status === 'unpaid' && (
                  <>
                    <p className="text-sm">
                      {t('dueBy')} <DateTimeWIB iso={i.dueAt} />
                    </p>
                    <Callout>
                      <p className="font-semibold">{t('simulationTitle')}</p>
                      <p>{t('simulationBody', { number: i.number })}</p>
                      <p className="num mt-1">{t('simulationAccount')}</p>
                    </Callout>
                    {i.claimedAt ? (
                      <p className="text-sm">
                        {t('claimedOn')} <DateTimeWIB iso={i.claimedAt} /> · {i.claimRef}
                      </p>
                    ) : (
                      <ClaimForm id={i.id} />
                    )}
                  </>
                )}
                {i.paidAt && (
                  <p className="text-sm text-muted">
                    {t('paidOn')} <DateTimeWIB iso={i.paidAt} />
                  </p>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
