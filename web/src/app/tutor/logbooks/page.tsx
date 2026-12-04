import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { BookOpen } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { cn } from '@/components/ui/cn';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { lessonService } from '@/features/lessons/lessons.service';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';
import { currentMonthKey, formatMonth } from '@/lib/format/time';

const URGENT = new Set(['fix', 'write', 'submit']);

export default async function TutorLogbooksPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/tutor/logbooks'>>(await searchParams);
  const t = await getTranslations('tutor.logbooks');
  const locale = await getLocale();
  // The API sorts by what to do first (fix, write, submit), then the newest month.
  const [classes, page] = await Promise.all([
    lessonService().then((s) => s.tutorClasses()),
    logbookService().then((s) => s.tutorList(params)),
  ]);
  const month = currentMonthKey();

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      {classes.items.length === 0 ? (
        <EmptyState icon={<BookOpen />} title={t('empty')} />
      ) : page.total === 0 && !params.q ? (
        <EmptyState icon={<BookOpen />} title={t('noLessons')} />
      ) : (
        <DataTable
          caption={t('title')}
          server={serverList(page, params)}
          columns={[
            { label: t('class'), sortKey: 'class' },
            { label: t('month'), sortKey: 'month' },
            { label: t('entries'), numeric: true, sortKey: 'entries' },
            { label: t('status'), sortKey: 'status' },
            { label: t('next'), sortKey: 'todo' },
            { label: t('actionCol') },
          ]}
          rows={page.items.map((lb) => {
            const urgent = URGENT.has(lb.next);
            return {
              id: `${lb.classId}-${lb.month}`,
              cells: [
                <Link key="c" href={`/tutor/classes/${lb.classId}`} className="font-medium hover:underline">
                  {lb.className}
                </Link>,
                <span key="m" className="whitespace-nowrap">
                  {formatMonth(lb.month, locale)}
                  {lb.month === month && (
                    <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold">
                      {t('current')}
                    </span>
                  )}
                </span>,
                t('progress', { done: lb.written, total: lb.lessons }),
                <StatusBadge key="s" group="logbook_statuses" code={lb.status} />,
                <span key="h" className="text-xs text-muted">
                  {t(`hint.${lb.next}`)}
                </span>,
                <Link
                  key="a"
                  href={`/tutor/logbooks/${lb.classId}/${lb.month}`}
                  className={cn(buttonClass(urgent ? 'accent' : 'ghost', 'sm'), 'whitespace-nowrap')}
                >
                  {t(`action.${lb.next}`, { count: lb.next === 'write' ? lb.missingEnded : 0 })}
                </Link>,
              ],
            };
          })}
        />
      )}
    </>
  );
}
