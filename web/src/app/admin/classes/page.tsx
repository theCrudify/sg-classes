import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler } from '@/features/meta/meta.service';
import { classService } from '@/features/classes/classes.service';

export default async function AdminClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  const t = await getTranslations('admin.classes');
  const [page, label] = await Promise.all([
    classService().then((s) => s.list(cursor)),
    getLocale().then(codeLabeler),
  ]);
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
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('name') },
            { label: t('tutor') },
            { label: t('seats'), numeric: true },
            { label: t('studentRate'), numeric: true },
            { label: t('tutorRate'), numeric: true },
            { label: t('status') },
          ]}
          rows={page.items.map((c) => ({
            id: c.id,
            values: [
              c.name,
              c.tutorName,
              c.seatsTaken,
              c.studentRate,
              c.tutorRate,
              label('class_statuses', c.status),
            ],
            cells: [
              <Link key="n" href={`/admin/classes/${c.id}`} className="font-medium hover:underline">
                {c.name}
              </Link>,
              c.tutorName,
              `${c.seatsTaken} / ${c.capacity}`,
              <Money key="s" amount={c.studentRate} />,
              <Money key="t" amount={c.tutorRate} />,
              <StatusBadge key="st" group="class_statuses" code={c.status} />,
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
