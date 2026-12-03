import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { codeLabeler } from '@/features/meta/meta.service';
import { rescheduleAction, tutorCancelAction } from '@/features/lessons/lessons.actions';
import { lessonService } from '@/features/lessons/lessons.service';
import { formatRange, isFuture, isoToWibLocal, monthStartIso } from '@/lib/format/time';
import { RescheduleLesson } from './RescheduleLesson';
import { CancelLesson } from './CancelLesson';
import { ScheduleForm } from './ScheduleForm';

export default async function TutorSchedulePage() {
  const t = await getTranslations('tutor.schedule');
  const locale = await getLocale();
  const label = await codeLabeler(locale);
  const lessons = await lessonService();
  const since = monthStartIso(-1);
  const [classes, list] = await Promise.all([lessons.tutorClasses(), lessons.tutorLessons({ from: since })]);
  const open = classes.items.filter((c) => c.status === 'active');
  return (
    <>
      <PageHeader title={t('title')} />
      <Card className="mb-6">
        <CardTitle>{t('new')}</CardTitle>
        {open.length === 0 ? (
          <p className="text-sm text-muted">{t('noClasses')}</p>
        ) : (
          <ScheduleForm classes={open.map((c) => ({ id: c.id, name: c.name }))} />
        )}
        <p className="mt-3 text-xs text-muted">{t('rules')}</p>
      </Card>
      {list.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('when') },
            { label: t('class') },
            { label: t('status') },
            { label: t('actions'), sortable: false },
          ]}
          rows={list.items.map((l) => ({
            id: l.id,
            values: [l.startsAt, l.className, label('lesson_statuses', l.status), null],
            cells: [
              <DateTimeWIB key="w" iso={l.startsAt} endIso={l.endsAt} />,
              l.className,
              <span key="s">
                <StatusBadge group="lesson_statuses" code={l.status} />
                {l.statusReason && <span className="mt-1 block text-xs text-muted">{l.statusReason}</span>}
              </span>,
              l.status === 'scheduled' && isFuture(l.startsAt) ? (
                <div key="a" className="flex flex-wrap gap-2">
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
              ) : null,
            ],
          }))}
        />
      )}
    </>
  );
}
