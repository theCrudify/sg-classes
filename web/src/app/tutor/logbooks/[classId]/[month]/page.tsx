import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/Button';
import { Callout, Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatMonth, isFuture, shiftMonth } from '@/lib/format/time';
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
  return (
    <>
      <PageHeader
        title={`${lb.className} · ${formatMonth(lb.month, locale)}`}
        action={<StatusBadge group="logbook_statuses" code={lb.status} />}
        filters={
          <nav className="flex gap-3 text-sm">
            <Link href={`/tutor/logbooks/${classId}/${shiftMonth(month, -1)}`} className="underline">
              ← {formatMonth(shiftMonth(month, -1), locale)}
            </Link>
            <Link href={`/tutor/logbooks/${classId}/${shiftMonth(month, 1)}`} className="underline">
              {formatMonth(shiftMonth(month, 1), locale)} →
            </Link>
          </nav>
        }
      />
      <div className="mb-4 flex flex-col gap-3">
        <Callout>{t('wholeClass')}</Callout>
        {latestReview?.action === 'request_changes' && lb.status === 'changes_requested' && (
          <Callout tone="danger">
            <p className="font-semibold">{t('changesRequested', { name: latestReview.adminName })}</p>
            <p className="whitespace-pre-line">{latestReview.note}</p>
          </Callout>
        )}
      </div>
      {lb.lessons.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">{t('noLessons')}</p>
        </Card>
      ) : (
        <ol className="flex flex-col gap-4">
          {lb.lessons.map(({ lesson, entry, attendance }) => {
            const ended = !isFuture(lesson.endsAt);
            const note = latestReview?.entryNotes[lesson.id];
            return (
              <li key={lesson.id}>
                <Card className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <DateTimeWIB iso={lesson.startsAt} endIso={lesson.endsAt} />
                    <Badge tone={entry ? 'success' : ended ? 'danger' : 'muted'}>
                      {entry ? t('written') : ended ? t('needsEntry') : t('upcoming')}
                    </Badge>
                  </div>
                  {note && lb.status === 'changes_requested' && <Callout tone="danger">{note}</Callout>}
                  {ended ? (
                    <EntryForm
                      lessonId={lesson.id}
                      entry={entry}
                      readOnly={!lb.canEdit}
                      roster={features.packages ? attendance : []}
                    />
                  ) : (
                    <p className="text-sm text-muted">{t('afterEnd')}</p>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {lb.submit.allowed && lb.id ? (
          <SubmitLogbook id={lb.id} count={lb.lessons.length} />
        ) : (
          <>
            <Button variant="accent" disabled>
              {t('submit')}
            </Button>
            {reason && <p className="text-sm text-muted">{reason}</p>}
          </>
        )}
      </div>
    </>
  );
}
