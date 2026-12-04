import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonClass } from '@/components/ui/Button';
import { Callout, Card, CardTitle } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/ui/DataTable';
import { timeRangeWIB } from '@/components/ui/DateChip';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { HoursBar } from '@/components/ui/HoursBar';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { RescheduleLesson } from '@/app/tutor/schedule/RescheduleLesson';
import { archiveClassAction } from '@/features/classes/classes.actions';
import { classService } from '@/features/classes/classes.service';
import { ProfitTable } from '@/features/classes/components/ProfitTable';
import { profitableFrom } from '@/features/classes/economics';
import { wibDay } from '@/features/lessons/calendar';
import { MonthCalendar } from '@/features/lessons/components/MonthCalendar';
import { adminChangeLessonAction } from '@/features/lessons/lessons.actions';
import { lessonService } from '@/features/lessons/lessons.service';
import { getFeatures } from '@/features/meta/meta.service';
import { TutorPay } from '@/features/reports/components/TutorPay';
import { reportService } from '@/features/reports/reports.service';
import { ApiError } from '@/lib/api/ApiClient';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';
import { formatHours, formatRupiah } from '@/lib/format/money';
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
import { LessonActions } from './LessonActions';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Everything about one class: its terms, its tutor, who is on it, its schedule and its money. */
export default async function AdminClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams & { month?: string; day?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const t = await getTranslations('admin.classes');
  const tp = await getTranslations('admin.packages');
  const ts = await getTranslations('tutor.schedule');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const classes = await classService();
  // `r` keeps the roster table's params apart from the schedule's month/day.
  const rosterParams = listParams<SortOf<'/admin/classes/{id}/students'>>(sp, 'r');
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

  const [cls, tutors, students, lessons, upcoming, report, features] = await Promise.all([
    classes.get(id).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    classes.tutors(),
    classes.students(id, rosterParams),
    lessonService().then((s) =>
      s.adminLessons({
        classId: id,
        from: `${month}-01T00:00:00+07:00`,
        to: `${shiftMonth(month, 1)}-01T00:00:00+07:00`,
      }),
    ),
    lessonService().then((s) => s.adminLessons({ classId: id, from: nowIso() })),
    // shortcut: first 100 classes of the report, filter by class id on the API when classes outgrow it.
    reportService().then((s) => s.profitability({ limit: 100 })),
    getFeatures(),
  ]);
  const [packages, attendance] = features.packages
    ? await Promise.all([classes.packages(id), classes.attendance(id)])
    : [{ items: [] }, { items: [] }];
  const pnl = report.items.find((r) => r.classId === id);
  const archived = cls.status === 'archived';
  const href = (q: { month?: string; day?: string }) => {
    const p = new URLSearchParams({ month: q.month ?? month });
    if (q.day) p.set('day', q.day);
    return `/admin/classes/${id}?${p}#schedule`;
  };
  const scheduled = lessons.items.filter((l) => l.status === 'scheduled');
  const dayLessons = lessons.items
    .filter((l) => wibDay(l.startsAt) === day)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming.items
    .filter((l) => l.status === 'scheduled' && isFuture(l.startsAt))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const from = profitableFrom(cls.studentRate, cls.tutorRate);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { weekday: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2026, 10, 2 + i)))
      .replace('.', ''),
  );
  const initials = cls.tutorName
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={cls.name}
        description={cls.description || undefined}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge group="class_statuses" code={cls.status} />
            {!archived && (
              <Link href={`/admin/classes/${id}/edit`} className={buttonClass('primary')}>
                <Pencil />
                {t('edit')}
              </Link>
            )}
            <ConfirmDialog
              trigger={archived ? t('reopen') : t('archive')}
              title={archived ? t('reopenTitle') : t('archiveTitle')}
              message={archived ? t('reopenMessage') : t('archiveMessage')}
              confirmLabel={archived ? t('reopen') : t('archive')}
              done={t('statusChanged')}
              action={archiveClassAction.bind(null, id)}
              hidden={{ status: archived ? 'active' : 'archived' }}
              variant={archived ? 'primary' : 'destructive'}
              triggerVariant="ghost"
            />
          </div>
        }
      />

      {/* Terms and tutor */}
      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>{t('specTitle')}</CardTitle>
          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            {[
              [
                t('packagePrice'),
                <>
                  <Money amount={cls.packagePrice} />{' '}
                  <span className="text-muted">· {t('packageHoursValue', { hours: cls.packageHours })}</span>
                </>,
              ],
              [
                t('seats'),
                <span key="s" className="num">
                  {cls.seatsTaken} / {cls.capacity}
                </span>,
              ],
              [t('studentRate'), <Money key="sr" amount={cls.studentRate} />],
              [t('tutorRate'), <Money key="tr" amount={cls.tutorRate} />],
              [
                t('profitableFrom'),
                from <= cls.capacity ? t('studentsCount', { count: from }) : t('neverProfitable'),
              ],
              [
                t('lessonRulesLabel'),
                t('lessonRulesValue', {
                  min: features.lessonRules.minMinutes,
                  max: features.lessonRules.maxMinutes,
                  step: features.lessonRules.stepMinutes,
                }),
              ],
            ].map(([k, v], i) => (
              <div key={i} className="flex flex-col gap-0.5 border-b border-cloud pb-3">
                <dt className="text-xs font-medium text-muted">{k}</dt>
                <dd className="font-semibold text-navy">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <CardTitle>{t('tutor')}</CardTitle>
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-navy text-sm font-semibold text-gold">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-navy">{cls.tutorName}</p>
              <p className="truncate text-xs text-muted">
                {t('tutorRateLine', { rate: formatRupiah(cls.tutorRate) })}
              </p>
            </div>
          </div>
          <dl className="mt-4 flex flex-col gap-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t('lessonsInMonth', { month: formatMonth(month, locale) })}</dt>
              <dd className="num font-semibold">{scheduled.length}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t('nextLesson')}</dt>
              <dd className="text-right font-semibold">{next ? <DateTimeWIB iso={next.startsAt} /> : '—'}</dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Students */}
      <section className="mb-6">
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-navy">
          {t('studentsTitle', { count: students.total, capacity: cls.capacity })}
        </h2>
        {students.total === 0 && !rosterParams.q ? (
          <Callout>{t('noStudents')}</Callout>
        ) : (
          <DataTable
            caption={t('studentsTitle', { count: students.total, capacity: cls.capacity })}
            server={serverList(students, rosterParams, 'r')}
            columns={[
              { label: t('student'), sortKey: 'name' },
              { label: t('status'), sortKey: 'status' },
              { label: t('hoursLeft'), sortKey: 'balance' },
              { label: t('activeSince'), sortKey: 'activatedAt' },
            ]}
            rows={students.items.map((s) => ({
              id: s.enrollmentId,
              cells: [
                <span key="n">
                  <Link href={`/admin/students/${s.studentId}`} className="font-medium hover:underline">
                    {s.fullName}
                  </Link>
                  <span className="block text-xs text-muted">{s.email}</span>
                </span>,
                <StatusBadge key="s" group="enrollment_statuses" code={s.status} />,
                <div key="h" className="min-w-40">
                  <HoursBar
                    minutes={s.balanceMinutes}
                    ofMinutes={cls.packageHours * 60}
                    low={s.status === 'exhausted'}
                    label={tc('hoursLeft', {
                      hours: formatHours(s.balanceMinutes, locale),
                      total: cls.packageHours,
                    })}
                  />
                </div>,
                s.activatedAt ? (
                  <DateTimeWIB key="a" iso={s.activatedAt} dateOnly />
                ) : (
                  <span key="a" className="text-muted">
                    {t('notPaidYet')}
                  </span>
                ),
              ],
            }))}
          />
        )}
      </section>

      {/* Schedule */}
      <section id="schedule" className="mb-6 scroll-mt-20">
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight text-navy">
                  {t('scheduleTitle', { month: formatMonth(month, locale) })}
                </h2>
                <p className="text-xs text-muted">{t('scheduleHint')}</p>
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
                  {ts('today')}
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
              moreLabel={(n) => ts('more', { count: n })}
              hrefFor={(d) => href({ day: d })}
              lessons={lessons.items.map((l) => ({
                id: l.id,
                startsAt: l.startsAt,
                endsAt: l.endsAt,
                mine: true,
                cancelled: l.status !== 'scheduled',
              }))}
            />
          </Card>
          <Card>
            <CardTitle>{ts('dayLessons', { date: formatDate(`${day}T12:00:00+07:00`, locale) })}</CardTitle>
            {dayLessons.length === 0 ? (
              <p className="text-sm text-muted">{ts('noneThatDay')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-cloud">
                {dayLessons.map((l) => (
                  <li key={l.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="num text-sm font-semibold text-navy">
                          {timeRangeWIB(l.startsAt, l.endsAt)}
                        </p>
                        <p className="text-xs text-muted">{l.tutorName}</p>
                        {l.statusReason && <p className="text-xs text-muted">{l.statusReason}</p>}
                      </div>
                      <StatusBadge group="lesson_statuses" code={l.status} />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {l.status === 'scheduled' && isFuture(l.startsAt) && (
                        <RescheduleLesson
                          id={l.id}
                          when={formatRange(l.startsAt, l.endsAt, locale)}
                          startsAt={isoToWibLocal(l.startsAt)}
                          endsAt={isoToWibLocal(l.endsAt)}
                          action={adminChangeLessonAction}
                          tutors={tutors}
                          tutorId={l.tutorId}
                        />
                      )}
                      {l.status === 'scheduled' && (isFuture(l.startsAt) || !isFuture(l.endsAt)) && (
                        <LessonActions
                          id={l.id}
                          when={formatRange(l.startsAt, l.endsAt, locale)}
                          ended={!isFuture(l.endsAt)}
                          students={cls.seatsTaken}
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </section>

      {/* Money */}
      <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-navy">{t('moneyTitle')}</h2>
      {pnl && (pnl.revenue !== 0 || pnl.tutorCost + pnl.tutorCostAccrued !== 0) ? (
        <StatStrip className="mb-5">
          <Stat
            label={t('revenue')}
            value={<Money amount={pnl.revenue} />}
            hint={t('revenueHint', { prepaid: formatRupiah(Math.max(0, pnl.revenue - pnl.consumedValue)) })}
          />
          <Stat
            label={t('tutorCost')}
            value={<TutorPay align="start" approved={pnl.tutorCost} awaiting={pnl.tutorCostAccrued} />}
            hint={t('tutorCostHint')}
          />
          <Stat label={t('margin')} value={<Money amount={pnl.margin} />} hint={t('marginHint')} />
          <Stat
            emphasis
            label={t('earnedMargin')}
            value={<Money amount={pnl.earnedMargin} />}
            hint={t('earnedHint')}
          />
        </StatStrip>
      ) : (
        <div className="mb-5">
          <Callout>{t('noMoneyYet')}</Callout>
        </div>
      )}
      <Card className="mb-6">
        <CardTitle>{t('simulation')}</CardTitle>
        <ProfitTable
          capacity={cls.capacity}
          packageHours={cls.packageHours}
          studentRate={cls.studentRate}
          tutorRate={cls.tutorRate}
          enrolled={cls.seatsTaken}
        />
      </Card>

      {features.packages && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardTitle>{tp('title')}</CardTitle>
            <ul className="flex flex-wrap gap-2">
              {packages.items.map((p) => (
                <li key={p.id}>
                  <Badge tone={p.isActive ? 'success' : 'muted'}>
                    {tp('option', { hours: p.hours })} · <Money amount={p.price} />
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardTitle>{tp('attendance')}</CardTitle>
            {attendance.items.length === 0 ? (
              <p className="text-sm text-muted">{tp('noAttendance')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-cloud text-sm">
                {attendance.items.map((l) => (
                  <li key={l.lessonId} className="py-2.5 first:pt-0 last:pb-0">
                    <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {l.marks.map((m) => (
                        <Badge
                          key={m.enrollmentId}
                          tone={m.present === false ? 'danger' : m.present ? 'success' : 'muted'}
                        >
                          {m.studentName}
                        </Badge>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
