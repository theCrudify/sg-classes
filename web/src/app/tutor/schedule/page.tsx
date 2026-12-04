import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight, LayoutGrid, Plus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { timeRangeWIB } from '@/components/ui/DateChip';
import { getFeatures } from '@/features/meta/meta.service';
import { rescheduleAction, tutorCancelAction } from '@/features/lessons/lessons.actions';
import { lessonService } from '@/features/lessons/lessons.service';
import { MonthCalendar } from '@/features/lessons/components/MonthCalendar';
import { wibDay } from '@/features/lessons/calendar';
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
import { ClassSpec } from '@/features/lessons/components/ClassSpec';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One class at a time: pick the class, pick a day on its month calendar (WIB), then add or
 * change that day's lessons beside it. Other classes' lessons show greyed so clashes are seen.
 */
export default async function TutorSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string; month?: string; day?: string; pick?: string }>;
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
  const [classes, list, features] = await Promise.all([
    lessons.tutorClasses(),
    lessons.tutorLessons({
      from: `${month}-01T00:00:00+07:00`,
      to: `${shiftMonth(month, 1)}-01T00:00:00+07:00`,
    }),
    getFeatures(),
  ]);
  const open = classes.items.filter((c) => c.status === 'active');
  const chosen = open.find((c) => c.id === sp.class);
  // One class: straight to its calendar. Several: pick one first, so only one class is on screen.
  const current = chosen ?? (open.length === 1 && !sp.pick ? open[0] : undefined);
  const href = (q: { class?: string; month?: string; day?: string }) => {
    const p = new URLSearchParams({ class: q.class ?? current?.id ?? '', month: q.month ?? month });
    if (q.day) p.set('day', q.day);
    return `/tutor/schedule?${p}`;
  };

  if (!current && open.length > 0) {
    const upcoming = await lessons.tutorLessons({ from: nowIso() });
    return (
      <>
        <PageHeader title={t('title')} description={t('pickHint')} />
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {open.map((c) => {
            const next = upcoming.items
              .filter((l) => l.classId === c.id && l.status === 'scheduled')
              .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
            const inMonth = list.items.filter((l) => l.classId === c.id && l.status === 'scheduled').length;
            return (
              <li key={c.id}>
                <Link
                  href={href({ class: c.id })}
                  className="group flex h-full flex-col gap-3 rounded-[var(--radius-card)] border border-cloud bg-white p-5 transition-colors hover:border-navy/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-semibold tracking-tight text-navy">{c.name}</h2>
                    <ChevronRight className="size-4 shrink-0 text-muted group-hover:text-navy" />
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <dt className="text-muted">{t('cardStudents')}</dt>
                    <dd className="num text-right text-navy">
                      {t('cardSeats', { taken: c.seatsTaken, capacity: c.capacity })}
                    </dd>
                    <dt className="text-muted">{t('cardMonth', { month: formatMonth(month, locale) })}</dt>
                    <dd className="num text-right text-navy">{t('cardLessons', { count: inMonth })}</dd>
                  </dl>
                  <p className="rounded-[var(--radius-control)] bg-surface px-3 py-2 text-sm">
                    <span className="block text-xs text-muted">{t('cardNext')}</span>
                    <span className="num font-medium text-navy">
                      {next ? formatRange(next.startsAt, next.endsAt, locale) : t('cardNone')}
                    </span>
                  </p>
                  <span className="mt-auto text-sm font-medium text-navy underline-offset-4 group-hover:underline">
                    {t('openCalendar')}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  if (!current) {
    return (
      <>
        <PageHeader title={t('title')} description={t('subtitle')} />
        <EmptyState title={t('noClasses')} />
      </>
    );
  }

  const spec = await lessons.tutorClass(current.id);
  const mine = list.items.filter((l) => l.classId === current.id);
  const sameDay = list.items
    .filter((l) => wibDay(l.startsAt) === day)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const dayLessons = sameDay.filter((l) => l.classId === current.id);
  const otherSameDay = sameDay.filter((l) => l.classId !== current.id && l.status === 'scheduled');
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { weekday: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2026, 10, 2 + i))) // 2 Nov 2026 is a Monday
      .replace('.', ''),
  );
  const dayIso = `${day}T12:00:00+07:00`;

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">{t('scheduleFor')}</p>
          <h2 className="truncate text-lg font-semibold tracking-tight text-navy">{current.name}</h2>
        </div>
        {open.length > 1 && (
          <Link href="/tutor/schedule?pick=1" className={buttonClass('ghost', 'sm')}>
            <LayoutGrid />
            {t('switchClass', { count: open.length })}
          </Link>
        )}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-navy">
                {formatMonth(month, locale)}
              </h2>
              <p className="text-xs text-muted">{t('calendarHint')}</p>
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
              mine: l.classId === current.id,
              cancelled: l.status !== 'scheduled',
            }))}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-navy" />
              {t('legendThis')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-cloud" />
              {t('legendOther')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="line-through">14:00</span>
              {t('legendCancelled')}
            </span>
            <span className="num ml-auto">
              {t('monthCount', { count: mine.filter((l) => l.status === 'scheduled').length })}
            </span>
          </div>
        </Card>

        <div className="flex flex-col gap-5 xl:sticky xl:top-20">
          <Card>
            <CardTitle>{t('specTitle')}</CardTitle>
            <ClassSpec
              spec={spec}
              rules={features.lessonRules}
              monthLabel={formatMonth(month, locale)}
              scheduledInMonth={{
                lessons: mine.filter((l) => l.status === 'scheduled').length,
                minutes: mine
                  .filter((l) => l.status === 'scheduled')
                  .reduce(
                    (m, l) => m + (new Date(l.endsAt).getTime() - new Date(l.startsAt).getTime()) / 60_000,
                    0,
                  ),
              }}
            />
          </Card>
          <Card>
            <CardTitle
              action={
                <Link
                  href={`/tutor/schedule/new?class=${current.id}&day=${day}`}
                  className={buttonClass('primary', 'sm')}
                >
                  <Plus />
                  {t('addShort')}
                </Link>
              }
            >
              {t('dayLessons', { date: formatDate(dayIso, locale) })}
            </CardTitle>
            {dayLessons.length === 0 ? (
              <p className="text-sm text-muted">{t('noneThatDay')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-cloud">
                {dayLessons.map((l) => {
                  return (
                    <li key={l.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="num text-sm font-semibold text-navy">
                            {timeRangeWIB(l.startsAt, l.endsAt)}
                          </p>
                          {l.statusReason && <p className="text-xs text-muted">{l.statusReason}</p>}
                        </div>
                        <StatusBadge group="lesson_statuses" code={l.status} />
                      </div>
                      {l.status === 'scheduled' && isFuture(l.startsAt) && (
                        <div className="flex flex-wrap gap-2">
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
                  );
                })}
              </ul>
            )}
            {otherSameDay.length > 0 && (
              <p className="mt-4 rounded-[var(--radius-control)] bg-surface px-3 py-2 text-xs text-muted">
                {t('otherSameDay', {
                  list: otherSameDay
                    .map((l) => `${timeRangeWIB(l.startsAt, l.endsAt)} ${l.className}`)
                    .join(', '),
                })}
              </p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
