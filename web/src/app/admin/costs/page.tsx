import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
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
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('month') },
            { label: t('class') },
            { label: t('category') },
            { label: t('amount'), numeric: true },
            { label: t('actions'), sortable: false },
          ]}
          rows={costs.items.map((c) => ({
            id: c.id,
            values: [
              c.month,
              [c.className ?? t('shared'), c.note].filter(Boolean).join(' '),
              categories.find((k) => k.code === c.category)?.label ?? c.category,
              c.amount,
              null,
            ],
            cells: [
              formatMonth(c.month, locale),
              <span key="c">
                {c.className ?? t('shared')}
                {c.note && <span className="block text-xs text-muted">{c.note}</span>}
              </span>,
              <StatusBadge key="k" group="cost_categories" code={c.category} />,
              <Money key="a" amount={c.amount} />,
              <DeleteCost key="x" id={c.id} amount={formatRupiah(c.amount)} />,
            ],
          }))}
        />
      )}
    </>
  );
}
