import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { classService } from '@/features/classes/classes.service';
import { costService } from '@/features/costs/costs.service';
import { getCodes, getFeatures } from '@/features/meta/meta.service';
import { formatRupiah } from '@/lib/format/money';
import { currentMonthKey, formatMonth } from '@/lib/format/time';
import { CostForm } from './CostForm';
import { DeleteCost } from './DeleteCost';

/** I3 overhead: shared costs are allocated to classes by hours taught that month. */
export default async function AdminCostsPage() {
  if (!(await getFeatures()).costsForecast) notFound();
  const t = await getTranslations('admin.costs');
  const locale = await getLocale();
  const [costs, classes, codes] = await Promise.all([
    (await costService()).list(),
    (await classService()).list(),
    getCodes(),
  ]);
  const categories = (codes.cost_categories ?? []).map((c) => ({
    code: c.code,
    label: locale === 'id' ? c.labelId : c.labelEn,
  }));
  return (
    <>
      <PageHeader title={t('title')} />
      <Card className="mb-6">
        <CostForm
          month={currentMonthKey()}
          classes={classes.items.map((c) => ({ id: c.id, name: c.name }))}
          categories={categories}
        />
        <p className="mt-3 text-xs text-muted">{t('help')}</p>
      </Card>
      {costs.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('month')}</Th>
              <Th>{t('class')}</Th>
              <Th>{t('category')}</Th>
              <Th numeric>{t('amount')}</Th>
              <Th>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {costs.items.map((c) => (
              <Tr key={c.id}>
                <Td>{formatMonth(c.month, locale)}</Td>
                <Td>
                  {c.className ?? t('shared')}
                  {c.note && <span className="block text-xs text-muted">{c.note}</span>}
                </Td>
                <Td>
                  <StatusBadge group="cost_categories" code={c.category} />
                </Td>
                <Td numeric>
                  <Money amount={c.amount} />
                </Td>
                <Td>
                  <DeleteCost id={c.id} amount={formatRupiah(c.amount)} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
