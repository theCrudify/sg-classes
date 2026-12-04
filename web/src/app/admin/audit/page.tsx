import { getTranslations } from 'next-intl/server';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { auditService } from '@/features/audit/audit.service';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/admin/audit-log'>>(await searchParams);
  const t = await getTranslations('admin.audit');
  const page = await (await auditService()).list(params);
  return (
    <>
      <PageHeader title={t('title')} />
      {page.total === 0 && !params.q ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(page, params)}
          columns={[
            { label: t('when'), sortKey: 'createdAt' },
            { label: t('who'), sortKey: 'actor' },
            { label: t('action'), sortKey: 'action' },
            { label: t('details') },
          ]}
          rows={page.items.map((a) => ({
            id: a.id,
            cells: [
              <DateTimeWIB key="w" iso={a.createdAt} />,
              a.actorName ?? t('system'),
              <code key="a" className="text-xs">
                {a.action}
              </code>,
              <div key="d" className="max-w-md text-xs text-muted">
                {a.reason && <p>{a.reason}</p>}
                {a.after != null && <code className="break-all">{JSON.stringify(a.after)}</code>}
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}
