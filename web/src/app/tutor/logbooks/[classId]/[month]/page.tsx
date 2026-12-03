import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Info } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/Button';
import { Callout, Card } from '@/components/ui/Card';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { DateChip, timeRangeWIB } from '@/components/ui/DateChip';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatMonth, isFuture, shiftMonth } from '@/lib/format/time';
import { EntryView } from '@/features/logbooks/components/EntryView';
import { EntryForm } from './EntryForm';
import { SubmitLogbook } from './SubmitLogbook';
import { getFeatures } from '@/features/meta/meta.service';

export default async function TutorLogbookPage({
  params,
}: {
  params: Promise<{ classId: string; month: string }>;
}) {
  const { classId, month } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  const t = await getTranslations('tutor.logbook');
  const locale = await getLocale();
  const lb = await (await logbookService()).month(classId, month).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const features = await getFeatures();
  const latestReview = lb.reviews[0];
  const missingEnded = lb.submit.missing.filter((m) => m.ended).length;
  const missingUpcoming = lb.submit.missing.filter((m) => !m.ended).length;
  const reason = !lb.isClassTutor
    ? t('reasonNotClassTutor')
    : !lb.canEdit
      ? t('reasonLocked')
      : !lb.submit.monthEnded
        ? t('reasonMonth')
        : !lb.id
          ? t('reasonEmpty')
          : missingEnded + missingUpcoming > 0
            ? t('reasonMissing', { count: missingEnded + missingUpcoming })
            : null;
  const ended = lb.lessons.filter(({ lesson }) => !isFuture(lesson.endsAt));
  const written = lb.lessons.filter(({ entry }) => entry).length;
  const pct = lb.lessons.length ? Math.round((written / lb.lessons.length) * 100) : 0;
  const monthLink = (offset: number) => `/tutor/logbooks/${classId}/${shiftMonth(month, offset)}`;
  return (
    <>
      <PageHeader
        eyebrow={lb.className}
        title={formatMonth(lb.month, locale)}
        action={
          <div className="flex items-center gap-2">
            <StatusBadge group="logbook_statuses" code={lb.status} />
            <Link
              href={monthLink(-1)}
              className={buttonClass('ghost', 'sm')}
              aria-label={formatMonth(shiftMonth(month, -1), locale)}
            >
              <ChevronLeft />
              {formatMonth(shiftMonth(month, -1), locale)}
            </Link>
            <Link
              href={monthLink(1)}
              className={buttonClass('ghost', 'sm')}
              aria-label={formatMonth(shiftMonth(month, 1), locale)}
            >
              {formatMonth(shiftMonth(month, 1), locale)}
              <ChevronRight />
            </Link>
          </div>
        }
      />
      <Card className="mb-4 flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="min-w-56 flex-1">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <p className="text-sm font-semibold">
              {t('progress', { done: written, total: lb.lessons.length })}
            </p>
            <p className="num text-xs text-muted">{t('endedCount', { count: ended.length })}</p>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-cloud/70"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {reason && !(lb.submit.allowed && lb.id) && <p className="max-w-xs text-xs text-muted">{reason}</p>}
          {lb.submit.allowed && lb.id ? (
            <SubmitLogbook id={lb.id} count={lb.lessons.length} />
          ) : lb.canEdit ? (
            <Button variant="accent" disabled>
              {t('submit')}
            </Button>
          ) : null}
        </div>
      </Card>
      <div className="mb-4 flex flex-col gap-3">
        <Callout icon={<Info />}>{t('wholeClass')}</Callout>
        {latestReview?.action === 'request_changes' && lb.status === 'changes_requested' && (
          <Callout tone="danger">
            <p className="font-semibold">{t('changesRequested', { name: latestReview.adminName })}</p>
            <p className="whitespace-pre-line">{latestReview.note}</p>
          </Callout>
        )}
      </div>
      {lb.lessons.length === 0 ? (
        <EmptyState icon={<CalendarDays />} title={t('noLessons')} />
      ) : (
        <ol className="flex flex-col gap-3">
          {lb.lessons.map(({ lesson, entry, attendance }) => {
            const isEnded = !isFuture(lesson.endsAt);
            const note = latestReview?.entryNotes[lesson.id];
            return (
              <li key={lesson.id}>
                <Card className="grid gap-4 md:grid-cols-[9rem_1fr]">
                  <div className="flex items-start gap-3 md:flex-col">
                    <DateChip iso={lesson.startsAt} locale={locale} />
                    <div className="flex flex-col gap-2 text-sm">
                      <time dateTime={lesson.startsAt} className="num font-medium">
                        {timeRangeWIB(lesson.startsAt, lesson.endsAt)}
                      </time>
                      <span>
                        <Badge tone={entry ? 'success' : isEnded ? 'danger' : 'muted'}>
                          {entry ? t('written') : isEnded ? t('needsEntry') : t('upcoming')}
                        </Badge>
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 md:border-l md:border-cloud md:pl-5">
                    {note && lb.status === 'changes_requested' && <Callout tone="danger">{note}</Callout>}
                    {!lb.canEdit && entry ? (
                      <EntryView entry={entry} />
                    ) : isEnded ? (
                      <EntryForm
                        lessonId={lesson.id}
                        entry={entry}
                        readOnly={!lb.canEdit}
                        roster={features.packages ? attendance : []}
                      />
                    ) : (
                      <p className="flex items-center gap-2 py-2 text-sm text-muted">
                        <Clock className="size-4" /> {t('afterEnd')}
                      </p>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
