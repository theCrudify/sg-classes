import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { DateChip, timeRangeWIB } from '@/components/ui/DateChip';
import { EntryView } from '@/features/logbooks/components/EntryView';
import { PageHeader } from '@/components/ui/States';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatMonth } from '@/lib/format/time';

/** One approved logbook. Text people wrote is shown as written, never translated (A3.1). */
export default async function StudentLogbookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = await getLocale();
  const lb = await (await logbookService()).studentDetail(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  return (
    <>
      <PageHeader eyebrow={lb.className} title={formatMonth(lb.month, locale)} />
      <ol className="flex flex-col gap-3">
        {lb.entries.map((e) => (
          <li key={e.id}>
            <Card className="flex gap-4">
              <DateChip iso={e.lessonStartsAt} locale={locale} />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <p className="num text-sm font-medium">{timeRangeWIB(e.lessonStartsAt, e.lessonEndsAt)}</p>
                <EntryView entry={e} />
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </>
  );
}
