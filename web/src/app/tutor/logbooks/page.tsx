import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { BookOpen, CalendarDays, ChevronRight } from 'lucide-react';
import { Card, CardTitle } from '@/components/ui/Card';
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
      <PageHeader title={t('title')} description={t('subtitle')} />
      {classes.items.length === 0 ? (
        <EmptyState icon={<BookOpen />} title={t('empty')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {classes.items.map((c) => (
            <Card key={c.id}>
              <CardTitle icon={<BookOpen />}>
                <Link href={`/tutor/classes/${c.id}`} className="hover:underline">
                  {c.name}
                </Link>
              </CardTitle>
              <ul className="flex flex-col gap-2">
                {months.map((m, i) => (
                  <li key={m}>
                    <Link
                      href={`/tutor/logbooks/${c.id}/${m}`}
                      className="group flex items-center gap-3 rounded-lg border border-cloud px-3 py-2.5 text-sm transition-colors hover:border-navy/30 hover:bg-canvas"
                    >
                      <CalendarDays className="size-4 text-navy/60" />
                      <span className="font-medium">{formatMonth(m, locale)}</span>
                      {i === 0 && (
                        <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-navy">
                          {t('current')}
                        </span>
                      )}
                      <ChevronRight className="ml-auto size-4 text-navy/40 transition-transform group-hover:translate-x-0.5" />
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
