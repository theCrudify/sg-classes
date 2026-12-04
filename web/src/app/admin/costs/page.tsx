import Link from 'next/link';
import { Plus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { costService } from '@/features/costs/costs.service';
import { getFeatures } from '@/features/meta/meta.service';
import { formatRupiah } from '@/lib/format/money';
import { formatMonth } from '@/lib/format/time';
import { DeleteCost } from './DeleteCost';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

/** I3 overhead: shared costs are allocated to classes by hours taught that month. */
export default async function AdminCostsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/admin/costs'>>(await searchParams);
  if (!(await getFeatures()).costsForecast) notFound();
  const t = await getTranslations('admin.costs');
  const locale = await getLocale();
  const costs = await (await costService()).list(params);
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('help')}
        action={
          <Link href="/admin/costs/new" className={buttonClass('primary')}>
            <Plus />
            {t('add')}
          </Link>
        }
      />
      {costs.total === 0 && !params.q ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(costs, params)}
          columns={[
            { label: t('month'), sortKey: 'month' },
            { label: t('class'), sortKey: 'className' },
            { label: t('category'), sortKey: 'category' },
            { label: t('amount'), numeric: true, sortKey: 'amount' },
            { label: t('actions') },
          ]}
          rows={costs.items.map((c) => ({
            id: c.id,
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
