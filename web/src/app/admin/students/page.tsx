import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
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
  const page = await (await studentService()).list(cursor);
  return (
    <>
      <PageHeader title={t('title')} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('student')}</Th>
              <Th>{t('classes')}</Th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((s) => (
              <Tr key={s.id}>
                <Td>
                  <Link href={`/admin/students/${s.id}`} className="font-medium hover:underline">
                    {s.fullName}
                  </Link>
                  <span className="block text-xs text-muted">{s.email}</span>
                </Td>
                <Td>
                  {s.enrollments.length === 0 ? (
                    <span className="text-muted">{t('notEnrolled')}</span>
                  ) : (
                    <ul className="flex flex-col gap-1">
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
                  )}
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
