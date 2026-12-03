import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { rescheduleAction, tutorCancelAction } from '@/features/lessons/lessons.actions';
import { lessonService } from '@/features/lessons/lessons.service';
import { formatRange, isFuture, isoToWibLocal, monthStartIso } from '@/lib/format/time';
import { RescheduleLesson } from './RescheduleLesson';
import { CancelLesson } from './CancelLesson';
import { ScheduleForm } from './ScheduleForm';

export default async function TutorSchedulePage() {
  const t = await getTranslations('tutor.schedule');
  const locale = await getLocale();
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
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('when')}</Th>
              <Th>{t('class')}</Th>
              <Th>{t('status')}</Th>
              <Th>{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((l) => (
              <Tr key={l.id}>
                <Td>
                  <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                </Td>
                <Td>{l.className}</Td>
                <Td>
                  <StatusBadge group="lesson_statuses" code={l.status} />
                  {l.statusReason && <p className="mt-1 text-xs text-muted">{l.statusReason}</p>}
                </Td>
                <Td>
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
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
