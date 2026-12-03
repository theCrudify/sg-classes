import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { auditService } from '@/features/audit/audit.service';

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  const t = await getTranslations('admin.audit');
  const page = await (await auditService()).list(cursor);
  return (
    <>
      <PageHeader title={t('title')} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('when') },
            { label: t('who') },
            { label: t('action') },
            { label: t('details') },
          ]}
          rows={page.items.map((a) => ({
            id: a.id,
            values: [
              a.createdAt,
              a.actorName ?? t('system'),
              a.action,
              [a.reason, a.after != null ? JSON.stringify(a.after) : null].filter(Boolean).join(' '),
            ],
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
      {page.nextCursor && (
        <Link href={`?cursor=${page.nextCursor}`} className={`${buttonClass('ghost', 'sm')} mt-4`}>
          {t('more')}
        </Link>
      )}
    </>
  );
}
