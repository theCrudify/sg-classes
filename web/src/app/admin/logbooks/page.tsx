import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler } from '@/features/meta/meta.service';
import { logbookService, type LogbookStatus } from '@/features/logbooks/logbooks.service';
import { formatMonth } from '@/lib/format/time';

const FILTERS = ['submitted', 'changes_requested', 'draft', 'approved'] as const;

export default async function AdminLogbooksPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; cursor?: string }>;
}) {
  const sp = await searchParams;
  const status = (
    (FILTERS as readonly string[]).includes(sp.status ?? '') ? sp.status : 'submitted'
  ) as LogbookStatus;
  const t = await getTranslations('admin.logbooks');
  const locale = await getLocale();
  const [page, label] = await Promise.all([
    logbookService().then((s) => s.list(status, sp.cursor)),
    codeLabeler(locale),
  ]);
  return (
    <>
      <PageHeader
        title={t('title')}
        filters={
          <nav className="flex flex-wrap gap-2" aria-label={t('filter')}>
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={`?status=${f}`}
                aria-current={f === status ? 'page' : undefined}
                className={cn(buttonClass('ghost', 'sm'), f === status && 'border-gold bg-gold-soft')}
              >
                <StatusBadge group="logbook_statuses" code={f} />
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
            { label: t('class') },
            { label: t('month') },
            { label: t('tutor') },
            { label: t('entries'), numeric: true },
            { label: t('status') },
          ]}
          rows={page.items.map((l) => ({
            id: l.id,
            values: [l.className, l.month, l.tutorName, l.entryCount, label('logbook_statuses', l.status)],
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
