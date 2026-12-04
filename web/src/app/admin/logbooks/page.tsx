import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { cn } from '@/components/ui/cn';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { logbookService, type LogbookStatus } from '@/features/logbooks/logbooks.service';
import { formatMonth } from '@/lib/format/time';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

const FILTERS = ['submitted', 'changes_requested', 'draft', 'approved'] as const;

export default async function AdminLogbooksPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const params = listParams<SortOf<'/admin/logbooks'>>(sp);
  const status = (
    (FILTERS as readonly string[]).includes(String(sp.status ?? '')) ? sp.status : 'submitted'
  ) as LogbookStatus;
  const t = await getTranslations('admin.logbooks');
  const locale = await getLocale();
  const page = await logbookService().then((s) => s.list({ ...params, status }));
  return (
    <>
      <PageHeader
        title={t('title')}
        filters={
          <nav
            className="inline-flex flex-wrap items-center gap-0.5 rounded-[var(--radius-control)] border border-cloud bg-canvas p-0.5"
            aria-label={t('filter')}
          >
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={`?status=${f}`}
                aria-current={f === status ? 'page' : undefined}
                className={cn(
                  'rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors',
                  f === status ? 'bg-white shadow-2xs' : 'opacity-75 hover:opacity-100',
                )}
              >
                <StatusBadge group="logbook_statuses" code={f} />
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
            { label: t('class'), sortKey: 'class' },
            { label: t('month'), sortKey: 'month' },
            { label: t('tutor'), sortKey: 'tutor' },
            { label: t('entries'), numeric: true, sortKey: 'entries' },
            { label: t('status'), sortKey: 'status' },
          ]}
          rows={page.items.map((l) => ({
            id: l.id,
            cells: [
              <Link key="c" href={`/admin/logbooks/${l.id}`} className="font-medium hover:underline">
                {l.className}
              </Link>,
              formatMonth(l.month, locale),
              l.tutorName,
              `${l.entryCount} / ${l.lessonCount}`,
              <StatusBadge key="s" group="logbook_statuses" code={l.status} />,
            ],
          }))}
        />
      )}
    </>
  );
}
