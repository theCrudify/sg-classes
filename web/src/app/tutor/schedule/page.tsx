import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
import { DayLessonForm } from './DayLessonForm';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One class at a time: pick the class, pick a day on its month calendar (WIB), then add or
 * change that day's lessons beside it. Other classes' lessons show greyed so clashes are seen.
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
  const [classes, list, features] = await Promise.all([
    lessons.tutorClasses(),
    lessons.tutorLessons({
      from: `${month}-01T00:00:00+07:00`,
      to: `${shiftMonth(month, 1)}-01T00:00:00+07:00`,
    }),
    getFeatures(),
  ]);
  const open = classes.items.filter((c) => c.status === 'active');
  const current = open.find((c) => c.id === sp.class) ?? open[0];
  const href = (q: { class?: string; month?: string; day?: string }) => {
    const p = new URLSearchParams({ class: q.class ?? current?.id ?? '', month: q.month ?? month });
    if (q.day) p.set('day', q.day);
    return `/tutor/schedule?${p}`;
  };

  if (!current) {
    return (
      <>
        <PageHeader title={t('title')} description={t('subtitle')} />
        <EmptyState title={t('noClasses')} />
      </>
    );
  }

  const mine = list.items.filter((l) => l.classId === current.id);
  const dayLessons = list.items
    .filter((l) => wibDay(l.startsAt) === day)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { weekday: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2026, 10, 2 + i))) // 2 Nov 2026 is a Monday
      .replace('.', ''),
  );
  const dayIso = `${day}T12:00:00+07:00`;

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />

      <nav aria-label={t('pickClass')} className="mb-5 flex flex-wrap gap-2">
        {open.map((c) => (
          <Link
            key={c.id}
            href={href({ class: c.id, day })}
            aria-current={c.id === current.id ? 'page' : undefined}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
              c.id === current.id
                ? 'border-navy bg-navy text-white'
                : 'border-cloud bg-white text-navy hover:border-navy/40',
            )}
          >
            {c.name}
          </Link>
        ))}
      </nav>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-navy">
                {formatMonth(month, locale)}
              </h2>
              <p className="text-xs text-muted">{t('calendarHint', { className: current.name })}</p>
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
            <CardTitle description={current.name}>
              {t('addFor', { date: formatDate(dayIso, locale) })}
            </CardTitle>
            <DayLessonForm classId={current.id} day={day} isPast={day < today} rules={features.lessonRules} />
          </Card>
          <Card>
            <CardTitle>{t('dayLessons', { date: formatDate(dayIso, locale) })}</CardTitle>
            {dayLessons.length === 0 ? (
              <p className="text-sm text-muted">{t('noneThatDay')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-cloud">
                {dayLessons.map((l) => {
                  const isMine = l.classId === current.id;
                  return (
                    <li key={l.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className={cn('num text-sm font-semibold', isMine ? 'text-navy' : 'text-muted')}>
                            {timeRangeWIB(l.startsAt, l.endsAt)}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {l.className}
                            {!isMine && ` · ${t('otherClass')}`}
                          </p>
                          {l.statusReason && <p className="text-xs text-muted">{l.statusReason}</p>}
                        </div>
                        <StatusBadge group="lesson_statuses" code={l.status} />
                      </div>
                      {isMine && l.status === 'scheduled' && isFuture(l.startsAt) && (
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
          </Card>
        </div>
      </div>
    </>
  );
}
