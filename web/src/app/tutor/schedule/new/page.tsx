import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/States';
import { classColor, wibDay } from '@/features/lessons/calendar';
import { ClassSpec } from '@/features/lessons/components/ClassSpec';
import { lessonService } from '@/features/lessons/lessons.service';
import { getFeatures } from '@/features/meta/meta.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatDate, formatMonth, nowIso, shiftMonth } from '@/lib/format/time';
import { DayLessonForm } from '../DayLessonForm';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Adding a lesson shows only the class it belongs to and the form, nothing else. */
export default async function NewLessonPage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string; day?: string }>;
}) {
  const sp = await searchParams;
  const t = await getTranslations('tutor.schedule');
  const locale = await getLocale();
  const today = wibDay(nowIso());
  const day = sp.day && DAY.test(sp.day) ? sp.day : today;
  const month = day.slice(0, 7);
  const lessons = await lessonService();

  if (!sp.class) {
    // Added from the all-classes calendar: ask which class first, nothing else on the page.
    const open = (await lessons.tutorClasses()).items.filter((c) => c.status === 'active');
    if (open.length === 0) notFound();
    return (
      <>
        <PageHeader
          title={t('newTitle')}
          description={t('pickForNewHint', { date: formatDate(`${day}T12:00:00+07:00`, locale) })}
          action={
            <Link href={`/tutor/schedule?day=${day}`} className={buttonClass('ghost')}>
              <ArrowLeft />
              {t('backToCalendar')}
            </Link>
          }
        />
        <Card className="max-w-xl">
          <CardTitle>{t('pickForNew')}</CardTitle>
          <ul className="flex flex-col divide-y divide-cloud">
            {open.map((c, i) => (
              <li key={c.id}>
                <Link
                  href={`/tutor/schedule/new?class=${c.id}&day=${day}`}
                  className="flex items-center gap-3 py-3 text-sm font-medium text-navy hover:underline"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: classColor(i) }}
                  />
                  <span className="flex-1">{c.name}</span>
                  <span className="num text-xs font-normal text-muted">
                    {t('cardSeats', { taken: c.seatsTaken, capacity: c.capacity })}
                  </span>
                  <ChevronRight className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </>
    );
  }

  const [spec, list, features] = await Promise.all([
    lessons.tutorClass(sp.class).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    lessons.tutorLessons({
      from: `${month}-01T00:00:00+07:00`,
      to: `${shiftMonth(month, 1)}-01T00:00:00+07:00`,
    }),
    getFeatures(),
  ]);
  const scheduled = list.items.filter((l) => l.classId === spec.id && l.status === 'scheduled');
  const back = `/tutor/schedule?class=${spec.id}&day=${day}`;
  return (
    <>
      <PageHeader
        eyebrow={spec.name}
        title={t('newTitle')}
        description={t('newHint')}
        action={
          <Link href={back} className={buttonClass('ghost')}>
            <ArrowLeft />
            {t('backToCalendar')}
          </Link>
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardTitle>{t('addFor', { date: formatDate(`${day}T12:00:00+07:00`, locale) })}</CardTitle>
          <DayLessonForm
            classId={spec.id}
            day={day}
            isPast={day < today}
            rules={features.lessonRules}
            roster={spec.roster}
          />
        </Card>
        <Card>
          <CardTitle>{t('specTitle')}</CardTitle>
          <ClassSpec
            spec={spec}
            rules={features.lessonRules}
            monthLabel={formatMonth(month, locale)}
            scheduledInMonth={{
              lessons: scheduled.length,
              minutes: scheduled.reduce(
                (m, l) => m + (new Date(l.endsAt).getTime() - new Date(l.startsAt).getTime()) / 60_000,
                0,
              ),
            }}
          />
        </Card>
      </div>
    </>
  );
}
