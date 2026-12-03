import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Callout, Card, CardTitle } from '@/components/ui/Card';
import { DateChip, timeRangeWIB } from '@/components/ui/DateChip';
import { EntryView } from '@/features/logbooks/components/EntryView';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatMonth, formatRange } from '@/lib/format/time';
import { ReviewActions } from './ReviewActions';

/** Entries per lesson beside the earnings preview; the preview is what approval posts (B5.7). */
export default async function AdminLogbookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('admin.review');
  const locale = await getLocale();
  const logbooks = await logbookService();
  const [lb, preview] = await Promise.all([
    logbooks.detail(id).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    logbooks.preview(id),
  ]);
  return (
    <>
      <PageHeader
        eyebrow={lb.className}
        title={formatMonth(lb.month, locale)}
        action={<StatusBadge group="logbook_statuses" code={lb.status} />}
      />
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="flex flex-col gap-4 lg:col-span-3">
          {lb.lessons.map(({ lesson, entry }) => (
            <Card key={lesson.id} className="flex gap-4">
              <DateChip iso={lesson.startsAt} locale={locale} />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  <span className="num font-semibold text-navy">
                    {timeRangeWIB(lesson.startsAt, lesson.endsAt)}
                  </span>
                  ·<span>{lesson.tutorName}</span>
                </p>
                {entry ? (
                  <EntryView entry={entry} />
                ) : (
                  <p className="text-sm font-medium text-danger-strong">{t('noEntry')}</p>
                )}
              </div>
            </Card>
          ))}
        </div>
        <div className="flex flex-col gap-4 lg:sticky lg:top-18 lg:col-span-2 lg:self-start">
          <Card className="overflow-hidden p-0">
            <div className="px-5 pt-4 pb-1">
              <CardTitle>{t('earnings')}</CardTitle>
            </div>
            <Table caption={t('earnings')} flush>
              <thead>
                <tr>
                  <Th>{t('date')}</Th>
                  <Th numeric>{t('minutes')}</Th>
                  <Th numeric>{t('rate')}</Th>
                  <Th numeric>{t('amount')}</Th>
                </tr>
              </thead>
              <tbody>
                {preview.lines.map((l) => (
                  <Tr key={l.lessonId}>
                    <Td>
                      <DateTimeWIB iso={l.startsAt} dateOnly />
                      <span className="block text-xs text-muted">{l.tutorName}</span>
                    </Td>
                    <Td numeric>{l.minutes}</Td>
                    <Td numeric>
                      <Money amount={l.rate} />
                    </Td>
                    <Td numeric>
                      <Money amount={l.amount} />
                    </Td>
                  </Tr>
                ))}
                <Tr className="bg-canvas/50">
                  <Td className="font-semibold">{t('total')}</Td>
                  <Td />
                  <Td />
                  <Td numeric className="font-semibold">
                    <Money amount={preview.total} />
                  </Td>
                </Tr>
              </tbody>
            </Table>
          </Card>
          {lb.status === 'submitted' && (
            <ReviewActions
              id={lb.id}
              total={preview.total}
              lessonsLabel={String(preview.lines.length)}
              lessons={lb.lessons.map(({ lesson }) => ({
                id: lesson.id,
                label: formatRange(lesson.startsAt, lesson.endsAt, locale),
              }))}
            />
          )}
          {lb.reviews.map((r) => (
            <Callout key={r.id} tone={r.action === 'approve' ? 'accent' : 'danger'}>
              <StatusBadge group="review_actions" code={r.action} /> · {r.adminName} ·{' '}
              <DateTimeWIB iso={r.createdAt} />
              {r.note && <p className="mt-1 whitespace-pre-line">{r.note}</p>}
            </Callout>
          ))}
        </div>
      </div>
    </>
  );
}
