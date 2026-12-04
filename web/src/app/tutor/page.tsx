import { taughtPending } from '@/features/earnings/pending';
import { HowItWorks } from '@/components/ui/HowItWorks';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, CalendarPlus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { DateChip } from '@/components/ui/DateChip';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat, StatStrip } from '@/components/ui/States';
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
      <HowItWorks title={t('howTitle')} steps={[t('how1'), t('how2'), t('how3'), t('how4')]} />
      <StatStrip className="mb-6">
        <Stat
          emphasis
          label={t('approved', { month: formatMonth(month, locale) })}
          value={<Money amount={statement.monthApproved} />}
          href="/tutor/earnings"
        />
        <Stat
          label={t('pending')}
          value={<Money amount={taughtPending(statement.lines)} />}
          href="/tutor/earnings"
        />
        <Stat
          label={t('upcomingLabel')}
          value={scheduled.length}
          href="/tutor/schedule"
          hint={t('upcomingHint')}
        />
        <Stat label={t('toWrite')} value={toWrite} href="/tutor/logbooks" hint={t('toWriteHint')} />
      </StatStrip>
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardTitle
            action={
              <Link
                href="/tutor/schedule"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
              >
                {t('schedule')} <ArrowRight className="size-3.5" />
              </Link>
            }
          >
            {t('next')}
          </CardTitle>
          {scheduled.length === 0 ? (
            <p className="text-sm text-muted">{t('noLessons')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-cloud">
              {scheduled.slice(0, 5).map((l) => (
                <li key={l.id} className="flex items-center gap-3.5 py-2.5 first:pt-0 last:pb-0">
                  <DateChip iso={l.startsAt} locale={locale} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy">{l.className}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="lg:col-span-2">
          <CardTitle>{t('needsEntries')}</CardTitle>
          {needing.length === 0 ? (
            <p className="text-sm text-muted">{t('allWritten')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-cloud">
              {needing.map((v) => (
                <li
                  key={`${v.classId}-${v.month}`}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-semibold text-navy">{v.className}</p>
                    <p className="text-xs text-muted">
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
