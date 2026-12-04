import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { BookOpen, CalendarClock, CalendarDays, ChevronRight, History, Hourglass } from 'lucide-react';
import { Callout, Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { HoursBar } from '@/components/ui/HoursBar';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { enrollmentService } from '@/features/enrollments/enrollments.service';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatHours } from '@/lib/format/money';
import { formatMonth, isFuture } from '@/lib/format/time';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

/** Paid classes only: lessons, the hour ledger and approved logbooks (C5). */
export default async function StudentClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const query = listParams<SortOf<'/student/classes/{classId}/ledger'>>(await searchParams);
  const t = await getTranslations('student.class');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const enrollments = await enrollmentService();
  const detail = await enrollments.myClass(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const [ledger, logbooks] = await Promise.all([
    enrollments.ledger(id, query),
    (await logbookService()).studentList(id),
  ]);
  const upcoming = detail.lessons.filter((l) => isFuture(l.startsAt) && l.status === 'scheduled');
  const past = detail.lessons.filter((l) => !isFuture(l.startsAt)).reverse();
  return (
    <>
      <PageHeader
        title={detail.className}
        action={<StatusBadge group="enrollment_statuses" code={detail.status} />}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardTitle icon={<Hourglass />}>{t('hours')}</CardTitle>
          <p className="num mb-2 text-3xl font-semibold tracking-tight">
            {formatHours(detail.balanceMinutes, locale)}
            <span className="ml-1 text-sm font-medium text-muted">/ {detail.packageHours} h</span>
          </p>
          <HoursBar
            minutes={detail.balanceMinutes}
            ofMinutes={detail.packageHours * 60}
            low={detail.lowBalance}
            label={tc('hoursLeft', {
              hours: formatHours(detail.balanceMinutes, locale),
              total: detail.packageHours,
            })}
          />
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('howHours')}</p>
          <p className="mt-3 text-sm text-muted">{t('tutor', { name: detail.tutorName })}</p>
          {detail.status === 'exhausted' && (
            <div className="mt-3">
              <Callout tone="danger">
                {t('exhausted')}{' '}
                <Link href="/student/invoices" className="font-medium underline">
                  {t('topUp')}
                </Link>
              </Callout>
            </div>
          )}
        </Card>
        <Card className="lg:col-span-2">
          <CardTitle icon={<CalendarClock />}>{t('upcoming')}</CardTitle>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted">
              {detail.status === 'exhausted' ? t('hiddenWhileExhausted') : t('noUpcoming')}
            </p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {upcoming.map((l) => (
                <li key={l.id} className="flex items-center gap-3 rounded-lg bg-canvas px-3 py-2">
                  <CalendarClock className="size-4 text-navy/60" />
                  <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle icon={<BookOpen />}>{t('logbooks')}</CardTitle>
          {logbooks.length === 0 ? (
            <p className="text-sm text-muted">{t('noLogbooks')}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {logbooks.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/student/logbooks/${l.id}`}
                    className="group flex items-center gap-3 rounded-lg border border-cloud px-3 py-2.5 transition-colors hover:border-navy/30 hover:bg-canvas"
                  >
                    <CalendarDays className="size-4 text-navy/60" />
                    <span className="font-medium">{formatMonth(l.month, locale)}</span>
                    <ChevronRight className="ml-auto size-4 text-navy/40 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardTitle icon={<History />}>{t('pastLessons')}</CardTitle>
          {past.length === 0 ? (
            <p className="text-sm text-muted">{t('noPast')}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {past.map((l) => (
                <li
                  key={l.id}
                  className="flex flex-wrap items-center gap-2 border-b border-cloud/70 pb-2 last:border-0 last:pb-0"
                >
                  <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                  {l.status !== 'scheduled' && <StatusBadge group="lesson_statuses" code={l.status} />}
                  {l.attended !== null && (
                    <Badge tone={l.attended ? 'success' : 'danger'}>
                      {l.attended ? t('present') : t('absent')}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
      <section className="mt-6">
        <h2 className="mb-3 text-base font-semibold">{t('ledger')}</h2>
        {ledger.total === 0 && !query.q ? (
          <EmptyState title={t('noLedger')} />
        ) : (
          <DataTable
            caption={t('ledger')}
            server={serverList(ledger, query)}
            columns={[
              { label: t('when'), sortKey: 'when' },
              { label: t('what'), sortKey: 'kind' },
              { label: t('change'), numeric: true, sortKey: 'change' },
            ]}
            rows={ledger.items.map((e) => ({
              id: e.id,
              cells: [
                <DateTimeWIB key="w" iso={e.lessonStartsAt ?? e.createdAt} />,
                <span key="k">
                  <StatusBadge group="ledger_kinds" code={e.kind} />{' '}
                  <span className="text-muted">{e.invoiceNumber ?? e.note ?? ''}</span>
                </span>,
                <span key="c" className={e.deltaMinutes < 0 ? '' : 'text-success-strong'}>
                  {e.deltaMinutes > 0 ? '+' : '−'}
                  {tc('hours', { hours: formatHours(Math.abs(e.deltaMinutes), locale) })}
                </span>,
              ],
            }))}
          />
        )}
      </section>
    </>
  );
}
