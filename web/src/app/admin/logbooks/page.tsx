import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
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
  const page = await (await logbookService()).list(status, sp.cursor);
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
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('class')}</Th>
              <Th>{t('month')}</Th>
              <Th>{t('tutor')}</Th>
              <Th numeric>{t('entries')}</Th>
              <Th>{t('status')}</Th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((l) => (
              <Tr key={l.id}>
                <Td>
                  <Link href={`/admin/logbooks/${l.id}`} className="font-medium hover:underline">
                    {l.className}
                  </Link>
                </Td>
                <Td>{formatMonth(l.month, locale)}</Td>
                <Td>{l.tutorName}</Td>
                <Td numeric>
                  {l.entryCount} / {l.lessonCount}
                </Td>
                <Td>
                  <StatusBadge group="logbook_statuses" code={l.status} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
