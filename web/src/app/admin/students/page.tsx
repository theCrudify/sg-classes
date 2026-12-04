import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { studentService } from '@/features/students/students.service';
import { formatHours } from '@/lib/format/money';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

export default async function AdminStudentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/admin/students'>>(await searchParams);
  const t = await getTranslations('admin.students');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const page = await studentService().then((s) => s.list(params));
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      {page.total === 0 && !params.q ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(page, params)}
          columns={[{ label: t('student'), sortKey: 'name' }, { label: t('classes') }]}
          rows={page.items.map((s) => ({
            id: s.id,
            cells: [
              <span key="n">
                <Link href={`/admin/students/${s.id}`} className="font-medium hover:underline">
                  {s.fullName}
                </Link>
                <span className="block text-xs text-muted">{s.email}</span>
              </span>,
              s.enrollments.length === 0 ? (
                <span key="c" className="text-muted">
                  {t('notEnrolled')}
                </span>
              ) : (
                <ul key="c" className="flex flex-col gap-1">
                  {s.enrollments.map((e) => (
                    <li key={e.enrollmentId} className="flex flex-wrap items-center gap-2">
                      <span>{e.className}</span>
                      <StatusBadge group="enrollment_statuses" code={e.status} />
                      <span className="num">
                        {tc('hours', { hours: formatHours(e.balanceMinutes, locale) })}
                      </span>
                    </li>
                  ))}
                </ul>
              ),
            ],
          }))}
        />
      )}
    </>
  );
}
