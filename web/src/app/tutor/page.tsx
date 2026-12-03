import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarPlus,
  Clock,
  Hourglass,
  PenLine,
  Wallet,
} from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { earningsService } from '@/features/earnings/earnings.service';
import { lessonService } from '@/features/lessons/lessons.service';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { getMe } from '@/lib/api/session';
import { currentMonthKey, formatMonth, nowIso, shiftMonth } from '@/lib/format/time';

export default async function TutorHome() {
  const t = await getTranslations('tutor.home');
  const locale = await getLocale();
  const month = currentMonthKey();
  const [lessons, earnings, logbooks, me] = await Promise.all([
    lessonService(),
    earningsService(),
    logbookService(),
    getMe(),
  ]);
  const [upcoming, myClasses, statement] = await Promise.all([
    lessons.tutorLessons({ from: nowIso() }),
    lessons.tutorClasses(),
    earnings.statement(month),
  ]);
  // Logbooks needing entries: this month and last month for each assigned class.
  const months = [shiftMonth(month, -1), month];
  const views = await Promise.all(
    myClasses.items.flatMap((c) => months.map((m) => logbooks.month(c.id, m).catch(() => null))),
  );
  const needing = views
    .filter((v) => v && v.canEdit && v.submit.missing.some((m) => m.ended))
    .map((v) => ({ ...v!, missingCount: v!.submit.missing.filter((m) => m.ended).length }));
  const scheduled = upcoming.items.filter((l) => l.status === 'scheduled');
  const toWrite = needing.reduce((s, v) => s + v.missingCount, 0);
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('greeting', { name: me?.fullName.split(' ')[0] ?? '' })}
        description={t('subtitle')}
        action={
          <Link href="/tutor/schedule" className={buttonClass('primary')}>
            <CalendarPlus />
            {t('newLesson')}
          </Link>
        }
      />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          emphasis
          icon={<Wallet />}
          label={t('approved', { month: formatMonth(month, locale) })}
          value={<Money amount={statement.monthApproved} />}
          href="/tutor/earnings"
        />
        <Stat
          icon={<Hourglass />}
          label={t('pending')}
          value={<Money amount={statement.monthPending} />}
          href="/tutor/earnings"
        />
        <Stat
          icon={<CalendarClock />}
          label={t('upcomingLabel')}
          value={scheduled.length}
          href="/tutor/schedule"
          hint={t('upcomingHint')}
        />
        <Stat
          icon={<PenLine />}
          label={t('toWrite')}
          value={toWrite}
          href="/tutor/logbooks"
          hint={t('toWriteHint')}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardTitle
            icon={<Clock />}
            action={
              <Link
                href="/tutor/schedule"
                className="inline-flex items-center gap-1 text-sm font-semibold hover:underline"
              >
                {t('schedule')} <ArrowRight className="size-4" />
              </Link>
            }
          >
            {t('next')}
          </CardTitle>
          {scheduled.length === 0 ? (
            <p className="text-sm text-muted">{t('noLessons')}</p>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {scheduled.slice(0, 5).map((l) => {
                const d = new Date(l.startsAt);
                const tz = { timeZone: 'Asia/Jakarta' } as const;
                return (
                  <li key={l.id} className="flex items-center gap-4 rounded-lg px-2 py-2.5 hover:bg-canvas">
                    <div className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-navy py-1.5 text-white">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-gold">
                        {d.toLocaleDateString(locale, { ...tz, month: 'short' })}
                      </span>
                      <span className="num text-lg leading-none font-bold">
                        {d.toLocaleDateString(locale, { ...tz, day: 'numeric' })}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{l.className}</p>
                      <p className="text-sm text-muted">
                        <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="lg:col-span-2">
          <CardTitle icon={<BookOpen />}>{t('needsEntries')}</CardTitle>
          {needing.length === 0 ? (
            <p className="text-sm text-muted">{t('allWritten')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {needing.map((v) => (
                <li
                  key={`${v.classId}-${v.month}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-cloud px-3 py-2.5"
                >
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-semibold">{v.className}</p>
                    <p className="text-muted">
                      {formatMonth(v.month, locale)} · {t('missing', { count: v.missingCount })}
                    </p>
                  </div>
                  <Link
                    href={`/tutor/logbooks/${v.classId}/${v.month}`}
                    className={buttonClass('ghost', 'sm')}
                  >
                    {t('write')}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
