import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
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
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('when')}</Th>
              <Th>{t('who')}</Th>
              <Th>{t('action')}</Th>
              <Th>{t('details')}</Th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((a) => (
              <Tr key={a.id}>
                <Td>
                  <DateTimeWIB iso={a.createdAt} />
                </Td>
                <Td>{a.actorName ?? t('system')}</Td>
                <Td>
                  <code className="text-xs">{a.action}</code>
                </Td>
                <Td className="max-w-md text-xs text-muted">
                  {a.reason && <p>{a.reason}</p>}
                  {a.after != null && <code className="break-all">{JSON.stringify(a.after)}</code>}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      {page.nextCursor && (
        <Link href={`?cursor=${page.nextCursor}`} className={`${buttonClass('ghost', 'sm')} mt-4`}>
          {t('more')}
        </Link>
      )}
    </>
  );
}
