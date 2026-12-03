import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { lessonService } from '@/features/lessons/lessons.service';
import { currentMonthKey, formatMonth, shiftMonth } from '@/lib/format/time';

export default async function TutorLogbooksPage() {
  const t = await getTranslations('tutor.logbooks');
  const locale = await getLocale();
  const classes = await (await lessonService()).tutorClasses();
  const month = currentMonthKey();
  const months = [month, shiftMonth(month, -1), shiftMonth(month, -2)];
  return (
    <>
      <PageHeader title={t('title')} />
      {classes.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {classes.items.map((c) => (
            <Card key={c.id}>
              <h2 className="mb-3 font-semibold">
                <Link href={`/tutor/classes/${c.id}`} className="hover:underline">
                  {c.name}
                </Link>
              </h2>
              <ul className="flex flex-col gap-1 text-sm">
                {months.map((m) => (
                  <li key={m}>
                    <Link
                      href={`/tutor/logbooks/${c.id}/${m}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {formatMonth(m, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
