import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { lessonService } from '@/features/lessons/lessons.service';
import { ApiError } from '@/lib/api/ApiClient';
import { currentMonthKey } from '@/lib/format/time';

/** The only rate a tutor sees is their own (A6). */
export default async function TutorClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('tutor.class');
  const lessons = await lessonService();
  const [cls, list] = await Promise.all([
    lessons.tutorClass(id).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    lessons.tutorLessons(),
  ]);
  const mine = list.items.filter((l) => l.classId === id);
  return (
    <>
      <PageHeader
        title={cls.name}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/tutor/logbooks/${id}/${currentMonthKey()}`} className={buttonClass('ghost')}>
              {t('logbook')}
            </Link>
            <Link href={`/tutor/schedule?class=${id}`} className={buttonClass('primary')}>
              <CalendarDays />
              {t('openSchedule')}
            </Link>
          </div>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label={t('rate')} value={<Money amount={cls.tutorRate} />} />
        <Stat label={t('students')} value={`${cls.roster.length} / ${cls.capacity}`} />
        <Stat label={t('package')} value={t('hours', { hours: cls.packageHours })} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>{t('roster')}</CardTitle>
          {cls.roster.length === 0 ? (
            <p className="text-sm text-muted">{t('noStudents')}</p>
          ) : (
            <ul className="text-sm">
              {cls.roster.map((s) => (
                <li key={s.fullName}>{s.fullName}</li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardTitle>{t('lessons')}</CardTitle>
          {mine.length === 0 ? (
            <p className="text-sm text-muted">{t('noLessons')}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {mine.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-2">
                  <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                  <StatusBadge group="lesson_statuses" code={l.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
