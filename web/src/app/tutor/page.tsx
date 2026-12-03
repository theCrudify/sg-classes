import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { earningsService } from '@/features/earnings/earnings.service';
import { lessonService } from '@/features/lessons/lessons.service';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { currentMonthKey, formatMonth, nowIso, shiftMonth } from '@/lib/format/time';

export default async function TutorHome() {
  const t = await getTranslations('tutor.home');
  const locale = await getLocale();
  const month = currentMonthKey();
  const [lessons, classes, earnings, logbooks] = await Promise.all([
    lessonService(),
    lessonService(),
    earningsService(),
    logbookService(),
  ]);
  const [upcoming, myClasses, statement] = await Promise.all([
    lessons.tutorLessons({ from: nowIso() }),
    classes.tutorClasses(),
    earnings.statement(month),
  ]);
  // Logbooks needing entries: this month and last month for each assigned class.
  const months = [shiftMonth(month, -1), month];
  const views = await Promise.all(
    myClasses.items.flatMap((c) => months.map((m) => logbooks.month(c.id, m).catch(() => null))),
  );
  const needing = views.filter((v) => v && v.canEdit && v.submit.missing.some((m) => m.ended));
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <Stat
          label={t('approved', { month: formatMonth(month, locale) })}
          value={<Money amount={statement.monthApproved} />}
          href="/tutor/earnings"
        />
        <Stat label={t('pending')} value={<Money amount={statement.monthPending} />} href="/tutor/earnings" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle
            action={
              <Link href="/tutor/schedule" className="text-sm underline">
                {t('schedule')}
              </Link>
            }
          >
            {t('next')}
          </CardTitle>
          {upcoming.items.filter((l) => l.status === 'scheduled').length === 0 ? (
            <p className="text-sm text-muted">{t('noLessons')}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {upcoming.items
                .filter((l) => l.status === 'scheduled')
                .slice(0, 5)
                .map((l) => (
                  <li key={l.id}>
                    <span className="font-medium">{l.className}</span>
                    <br />
                    <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                  </li>
                ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardTitle>{t('needsEntries')}</CardTitle>
          {needing.length === 0 ? (
            <p className="text-sm text-muted">{t('allWritten')}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {needing.map((v) => (
                <li key={`${v!.classId}-${v!.month}`}>
                  <Link
                    href={`/tutor/logbooks/${v!.classId}/${v!.month}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {v!.className} · {formatMonth(v!.month, locale)}
                  </Link>{' '}
                  <span className="text-muted">
                    {t('missing', { count: v!.submit.missing.filter((m) => m.ended).length })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
