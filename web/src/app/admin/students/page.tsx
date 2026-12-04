import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler } from '@/features/meta/meta.service';
import { studentService } from '@/features/students/students.service';
import { formatHours } from '@/lib/format/money';

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  const t = await getTranslations('admin.students');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const [page, label] = await Promise.all([
    studentService().then((s) => s.list(cursor)),
    codeLabeler(locale),
  ]);
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[{ label: t('student') }, { label: t('classes') }]}
          rows={page.items.map((s) => ({
            id: s.id,
            values: [
              `${s.fullName} ${s.email}`,
              s.enrollments.length === 0
                ? t('notEnrolled')
                : s.enrollments
                    .map((e) => `${e.className} ${label('enrollment_statuses', e.status)}`)
                    .join(' '),
            ],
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
      {page.nextCursor && (
        <Link href={`?cursor=${page.nextCursor}`} className={`${buttonClass('ghost', 'sm')} mt-4`}>
          {t('more')}
        </Link>
      )}
    </>
  );
}
