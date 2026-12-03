import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { classService } from '@/features/classes/classes.service';

export default async function AdminClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  const t = await getTranslations('admin.classes');
  const page = await (await classService()).list(cursor);
  const create = (
    <Link href="/admin/classes/new" className={buttonClass('primary')}>
      {t('new')}
    </Link>
  );
  return (
    <>
      <PageHeader title={t('title')} action={create} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} action={create} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('name')}</Th>
              <Th>{t('tutor')}</Th>
              <Th numeric>{t('seats')}</Th>
              <Th numeric>{t('studentRate')}</Th>
              <Th numeric>{t('tutorRate')}</Th>
              <Th>{t('status')}</Th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((c) => (
              <Tr key={c.id}>
                <Td>
                  <Link href={`/admin/classes/${c.id}`} className="font-medium hover:underline">
                    {c.name}
                  </Link>
                </Td>
                <Td>{c.tutorName}</Td>
                <Td numeric>
                  {c.seatsTaken} / {c.capacity}
                </Td>
                <Td numeric>
                  <Money amount={c.studentRate} />
                </Td>
                <Td numeric>
                  <Money amount={c.tutorRate} />
                </Td>
                <Td>
                  <StatusBadge group="class_statuses" code={c.status} />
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
