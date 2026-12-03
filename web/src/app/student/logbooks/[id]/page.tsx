import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { PageHeader } from '@/components/ui/States';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatMonth } from '@/lib/format/time';

/** One approved logbook. Text people wrote is shown as written, never translated (A3.1). */
export default async function StudentLogbookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('logbook');
  const locale = await getLocale();
  const lb = await (await logbookService()).studentDetail(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  return (
    <>
      <PageHeader title={`${lb.className} · ${formatMonth(lb.month, locale)}`} />
      <ol className="flex flex-col gap-4">
        {lb.entries.map((e) => (
          <li key={e.id}>
            <Card className="flex flex-col gap-3">
              <p className="text-sm text-muted">
                <DateTimeWIB iso={e.lessonStartsAt} endIso={e.lessonEndsAt} />
              </p>
              <h2 className="font-semibold">{e.topic}</h2>
              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="font-medium">{t('activities')}</dt>
                  <dd className="whitespace-pre-line">{e.activities}</dd>
                </div>
                <div>
                  <dt className="font-medium">{t('observation')}</dt>
                  <dd className="whitespace-pre-line">{e.observation}</dd>
                </div>
                <div>
                  <dt className="font-medium">{t('recommendation')}</dt>
                  <dd className="whitespace-pre-line">{e.recommendation}</dd>
                </div>
              </dl>
            </Card>
          </li>
        ))}
      </ol>
    </>
  );
}
