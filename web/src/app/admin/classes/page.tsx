import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { classService } from '@/features/classes/classes.service';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

export default async function AdminClassesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/admin/classes'>>(await searchParams);
  const t = await getTranslations('admin.classes');
  const page = await classService().then((s) => s.list(params));
  const create = (
    <Link href="/admin/classes/new" className={buttonClass('primary')}>
      {t('new')}
    </Link>
  );
  return (
    <>
      <PageHeader title={t('title')} action={create} />
      {page.total === 0 && !params.q ? (
        <EmptyState title={t('empty')} action={create} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(page, params)}
          columns={[
            { label: t('name'), sortKey: 'name' },
            { label: t('tutor'), sortKey: 'tutor' },
            { label: t('seats'), numeric: true, sortKey: 'seats' },
            { label: t('studentRate'), numeric: true, sortKey: 'studentRate' },
            { label: t('tutorRate'), numeric: true, sortKey: 'tutorRate' },
            { label: t('status'), sortKey: 'status' },
          ]}
          rows={page.items.map((c) => ({
            id: c.id,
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
    </>
  );
}
