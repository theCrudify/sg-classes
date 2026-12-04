import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { cn } from '@/components/ui/cn';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { timeRangeWIB } from '@/components/ui/DateChip';
import { getFeatures } from '@/features/meta/meta.service';
import { rescheduleAction, tutorCancelAction } from '@/features/lessons/lessons.actions';
import { lessonService } from '@/features/lessons/lessons.service';
import { MonthCalendar } from '@/features/lessons/components/MonthCalendar';
import { ClassSpec } from '@/features/lessons/components/ClassSpec';
import { classColor, wibDay } from '@/features/lessons/calendar';
import {
  currentMonthKey,
  formatDate,
  formatMonth,
  formatRange,
  isFuture,
  isoToWibLocal,
  nowIso,
  shiftMonth,
} from '@/lib/format/time';
import { RescheduleLesson } from './RescheduleLesson';
import { CancelLesson } from './CancelLesson';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const minutesOf = (l: { startsAt: string; endsAt: string }) =>
  (Date.parse(l.endsAt) - Date.parse(l.startsAt)) / 60_000;

/**
 * Every class on one calendar, one colour per class, so a tutor with several classes sees and
 * controls them all at once. A filter narrows to one class (its spec then shows beside it).
 * The API already refuses a lesson that overlaps another of the same tutor.
 */
export default async function TutorSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string; month?: string; day?: string }>;
}) {
  const sp = await searchParams;
  const t = await getTranslations('tutor.schedule');
  const locale = await getLocale();
  const lessons = await lessonService();
  const today = wibDay(nowIso());
  const month =
    sp.month && MONTH.test(sp.month)
      ? sp.month
      : sp.day && DAY.test(sp.day)
        ? sp.day.slice(0, 7)
        : currentMonthKey();
  const day =
    sp.day && DAY.test(sp.day) && sp.day.startsWith(month)
      ? sp.day
      : today.startsWith(month)
        ? today
        : `${month}-01`;
  const [classes, list, upcoming, features] = await Promise.all([
    lessons.tutorClasses(),
    lessons.tutorLessons({
      from: `${month}-01T00:00:00+07:00`,
      to: `${shiftMonth(month, 1)}-01T00:00:00+07:00`,
    }),
    lessons.tutorLessons({ from: nowIso() }),
    getFeatures(),
  ]);
  const open = classes.items.filter((c) => c.status === 'active');

  if (open.length === 0) {
    return (
      <>
        <PageHeader title={t('title')} description={t('subtitle')} />
        <EmptyState title={t('noClasses')} />
      </>
    );
  }

  const many = open.length > 1;
  const color = new Map(open.map((c, i) => [c.id, classColor(i)]));
  // "All classes" is the default; one class is a filter. A tutor with one class just sees it.
  const focus = open.find((c) => c.id === sp.class) ?? (many ? undefined : open[0]);
  const href = (q: { class?: string | null; month?: string; day?: string }) => {
    const p = new URLSearchParams({ month: q.month ?? month });
    const cls = q.class === undefined ? focus?.id : q.class;
    if (cls && many) p.set('class', cls);
    if (q.day) p.set('day', q.day);
    return `/tutor/schedule?${p}`;
  };

  const scheduled = list.items.filter((l) => l.status === 'scheduled');
  const dayLessons = list.items
    .filter((l) => wibDay(l.startsAt) === day && (!focus || l.classId === focus.id))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const hours = new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-GB', { maximumFractionDigits: 1 });
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { weekday: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2026, 10, 2 + i))) // 2 Nov 2026 is a Monday
      .replace('.', ''),
  );
  const addHref = focus
    ? `/tutor/schedule/new?class=${focus.id}&day=${day}`
    : `/tutor/schedule/new?day=${day}`;
  const spec = focus ? await lessons.tutorClass(focus.id) : null;
  const focusScheduled = focus ? scheduled.filter((l) => l.classId === focus.id) : [];
  const dot = (classId: string, size = 'size-2.5') => (
    <span className={cn(size, 'shrink-0 rounded-full')} style={{ backgroundColor: color.get(classId) }} />
  );

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />

      {many && (
        <Card className="mb-5">
          <CardTitle>{t('overviewTitle', { month: formatMonth(month, locale) })}</CardTitle>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-cloud text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">{t('colClass')}</th>
                  <th className="px-3 py-2 font-medium">{t('colStudents')}</th>
                  <th className="px-3 py-2 font-medium">{t('colMonth')}</th>
                  <th className="px-3 py-2 font-medium">{t('colNext')}</th>
                  <th className="px-5 py-2">
                    <span className="sr-only">{t('actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {open.map((c) => {
                  const inMonth = scheduled.filter((l) => l.classId === c.id);
                  const next = upcoming.items
                    .filter((l) => l.classId === c.id && l.status === 'scheduled')
                    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
                  return (
                    <tr
                      key={c.id}
                      className={cn(
                        'border-b border-cloud last:border-b-0',
                        focus?.id === c.id && 'bg-gold-soft/40',
                      )}
                    >
                      <td className="px-5 py-2.5">
                        <Link
                          href={href({ class: c.id, day })}
                          scroll={false}
                          className="flex items-center gap-2 font-medium text-navy hover:underline"
                        >
                          {dot(c.id)}
                          {c.name}
                        </Link>
                      </td>
                      <td className="num px-3 py-2.5 text-navy">
                        {t('cardSeats', { taken: c.seatsTaken, capacity: c.capacity })}
                      </td>
                      <td className="num px-3 py-2.5 text-navy">
                        {t('monthSummary', {
                          count: inMonth.length,
                          hours: hours.format(inMonth.reduce((m, l) => m + minutesOf(l), 0) / 60),
                        })}
                      </td>
                      <td className="num px-3 py-2.5 text-navy">
                        {next ? (
                          formatRange(next.startsAt, next.endsAt, locale)
                        ) : (
                          <span className="text-muted">{t('cardNone')}</span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <Link
                          href={`/tutor/schedule/new?class=${c.id}&day=${day}`}
                          className={buttonClass('ghost', 'sm')}
                          aria-label={`${t('addShort')} · ${c.name}`}
                        >
                          <Plus />
                          {t('addShort')}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {many && (
        <nav aria-label={t('filterLabel')} className="mb-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-muted">{t('filterLabel')}</span>
          {[{ id: null, name: t('allClasses') }, ...open].map((c) => {
            const active = (focus?.id ?? null) === c.id;
            return (
              <Link
                key={c.id ?? 'all'}
                href={href({ class: c.id, day })}
                scroll={false}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors',
                  active
                    ? 'border-navy bg-navy text-white'
                    : 'border-cloud bg-white text-navy hover:border-navy/40',
                )}
              >
                {c.id && dot(c.id, 'size-2')}
                {c.name}
              </Link>
            );
          })}
        </nav>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-navy">
                {formatMonth(month, locale)}
                <span className="font-normal text-muted"> · {focus ? focus.name : t('allClasses')}</span>
              </h2>
              <p className="text-xs text-muted">{t(focus && many ? 'calendarHint' : 'calendarHintAll')}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href={href({ month: shiftMonth(month, -1) })}
                scroll={false}
                className={buttonClass('ghost', 'sm')}
                aria-label={formatMonth(shiftMonth(month, -1), locale)}
              >
                <ChevronLeft />
              </Link>
              <Link
                href={href({ month: today.slice(0, 7), day: today })}
                scroll={false}
                className={buttonClass('ghost', 'sm')}
              >
                {t('today')}
              </Link>
              <Link
                href={href({ month: shiftMonth(month, 1) })}
                scroll={false}
                className={buttonClass('ghost', 'sm')}
                aria-label={formatMonth(shiftMonth(month, 1), locale)}
              >
                <ChevronRight />
              </Link>
            </div>
          </div>
          <MonthCalendar
            month={month}
            selected={day}
            today={today}
            locale={locale}
            weekdays={weekdays}
            moreLabel={(n) => t('more', { count: n })}
            hrefFor={(d) => href({ day: d })}
            lessons={list.items.map((l) => ({
              id: l.id,
              startsAt: l.startsAt,
              endsAt: l.endsAt,
              mine: !focus || l.classId === focus.id,
              color: color.get(l.classId),
              cancelled: l.status !== 'scheduled',
            }))}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
            {many &&
              open.map((c) => (
                <span
                  key={c.id}
                  className={cn('flex items-center gap-1.5', focus && focus.id !== c.id && 'opacity-50')}
                >
                  <span className="size-2.5 rounded-sm" style={{ backgroundColor: color.get(c.id) }} />
                  {c.name}
                </span>
              ))}
            <span className="flex items-center gap-1.5">
              <span className="line-through">14:00</span>
              {t('legendCancelled')}
            </span>
          </div>
        </Card>

        <div className="flex flex-col gap-5 xl:sticky xl:top-20">
          <Card>
            <CardTitle
              action={
                <Link href={addHref} className={buttonClass('primary', 'sm')}>
                  <Plus />
                  {t('addShort')}
                </Link>
              }
            >
              {t('dayLessons', { date: formatDate(`${day}T12:00:00+07:00`, locale) })}
            </CardTitle>
            {dayLessons.length === 0 ? (
              <p className="text-sm text-muted">{t('noneThatDay')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-cloud">
                {dayLessons.map((l) => (
                  <li key={l.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="num flex items-center gap-2 text-sm font-semibold text-navy">
                          {dot(l.classId)}
                          {timeRangeWIB(l.startsAt, l.endsAt)}
                        </p>
                        <p className="truncate pl-[18px] text-xs text-muted">{l.className}</p>
                        {l.statusReason && <p className="pl-[18px] text-xs text-muted">{l.statusReason}</p>}
                      </div>
                      <StatusBadge group="lesson_statuses" code={l.status} />
                    </div>
                    {l.status === 'scheduled' && isFuture(l.startsAt) && (
                      <div className="flex flex-wrap gap-2 pl-[18px]">
                        <RescheduleLesson
                          id={l.id}
                          when={formatRange(l.startsAt, l.endsAt, locale)}
                          startsAt={isoToWibLocal(l.startsAt)}
                          endsAt={isoToWibLocal(l.endsAt)}
                          action={rescheduleAction}
                        />
                        <CancelLesson
                          id={l.id}
                          when={formatRange(l.startsAt, l.endsAt, locale)}
                          action={tutorCancelAction}
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {spec && (
            <Card>
              <CardTitle>{t('specTitle')}</CardTitle>
              <ClassSpec
                spec={spec}
                rules={features.lessonRules}
                monthLabel={formatMonth(month, locale)}
                scheduledInMonth={{
                  lessons: focusScheduled.length,
                  minutes: focusScheduled.reduce((m, l) => m + minutesOf(l), 0),
                }}
              />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
