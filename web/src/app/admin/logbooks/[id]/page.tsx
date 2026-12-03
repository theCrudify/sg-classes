import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Callout, Card, CardTitle } from '@/components/ui/Card';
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
  const tl = await getTranslations('logbook');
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
        title={`${lb.className} · ${formatMonth(lb.month, locale)}`}
        action={<StatusBadge group="logbook_statuses" code={lb.status} />}
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="flex flex-col gap-4 lg:col-span-3">
          {lb.lessons.map(({ lesson, entry }) => (
            <Card key={lesson.id} className="flex flex-col gap-2">
              <p className="text-sm text-muted">
                <DateTimeWIB iso={lesson.startsAt} endIso={lesson.endsAt} /> · {lesson.tutorName}
              </p>
              {entry ? (
                <>
                  <h2 className="font-semibold">{entry.topic}</h2>
                  <dl className="grid gap-2 text-sm">
                    <div>
                      <dt className="font-medium">{tl('activities')}</dt>
                      <dd className="whitespace-pre-line">{entry.activities}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">{tl('observation')}</dt>
                      <dd className="whitespace-pre-line">{entry.observation}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">{tl('recommendation')}</dt>
                      <dd className="whitespace-pre-line">{entry.recommendation}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <p className="text-sm text-danger-strong">{t('noEntry')}</p>
              )}
            </Card>
          ))}
        </div>
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardTitle>{t('earnings')}</CardTitle>
            <Table caption={t('earnings')}>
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
                <Tr>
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
