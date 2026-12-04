import { HowItWorks } from '@/components/ui/HowItWorks';
import { TodoList } from '@/components/ui/TodoList';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, CalendarPlus } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { DateChip } from '@/components/ui/DateChip';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { earningsService } from '@/features/earnings/earnings.service';
import { lessonService } from '@/features/lessons/lessons.service';
import { logbookService } from '@/features/logbooks/logbooks.service';
import { getMe } from '@/lib/api/session';
import { currentMonthKey, formatMonth, nowIso } from '@/lib/format/time';

export default async function TutorHome() {
  const t = await getTranslations('tutor.home');
  const locale = await getLocale();
  const month = currentMonthKey();
  const [lessons, earnings, logbooks, me] = await Promise.all([
    lessonService(),
    earningsService(),
    logbookService(),
    getMe(),
  ]);
  const [upcoming, statement, logbookRows] = await Promise.all([
    lessons.tutorLessons({ from: nowIso() }),
    earnings.statement(month),
    // shortcut: the 100 most urgent (class, month) rows; urgent ones sort first, so the to-do list is complete unless 100+ months need work.
    logbooks.tutorList({ sort: 'todo', dir: 'desc', limit: 100 }),
  ]);
  // Logbooks needing entries, and logbooks ready to submit.
  const needing = logbookRows.items.filter((v) => v.canEdit && v.missingEnded > 0);
  const ready = logbookRows.items.filter((v) => v.canSubmit);
  const scheduled = upcoming.items.filter((l) => l.status === 'scheduled');
  const todos = [
    ...needing.map((v) => ({
      key: `w-${v.classId}-${v.month}`,
      text: t('todoWrite', { count: v.missingEnded, className: v.className }),
      hint: t('todoWriteHint', { month: formatMonth(v.month, locale) }),
      href: `/tutor/logbooks/${v.classId}/${v.month}`,
      action: t('write'),
      urgent: v.month < month,
    })),
    ...ready.map((v) => ({
      key: `s-${v.classId}-${v.month}`,
      text: t('todoSubmit', { className: v.className, month: formatMonth(v.month, locale) }),
      hint: t('todoSubmitHint'),
      href: `/tutor/logbooks/${v.classId}/${v.month}`,
      action: t('submit'),
      urgent: true,
    })),
  ];
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('greeting', { name: me?.fullName.split(' ')[0] ?? '' })}
        description={t('subtitle')}
        action={
          <Link href="/tutor/schedule" className={buttonClass('primary')}>
            <CalendarPlus />
            {t('newLesson')}
          </Link>
        }
      />
      <TodoList title={t('todoTitle')} done={t('allDone')} items={todos} />
      <StatStrip className="mb-6">
        <Stat
          label={t('upcomingLabel')}
          value={scheduled.length}
          href="/tutor/schedule"
          hint={t('upcomingHint')}
        />
        <Stat
          label={t('pending')}
          value={<Money amount={statement.monthTaughtPending} />}
          href="/tutor/earnings"
          hint={t('pendingHint')}
        />
        <Stat
          emphasis
          label={t('approved', { month: formatMonth(month, locale) })}
          value={<Money amount={statement.monthApproved} />}
          href="/tutor/earnings"
          hint={t('approvedHint')}
        />
      </StatStrip>
      <Card className="mb-6">
        <CardTitle
          action={
            <Link
              href="/tutor/schedule"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
            >
              {t('schedule')} <ArrowRight className="size-3.5" />
            </Link>
          }
        >
          {t('next')}
        </CardTitle>
        {scheduled.length === 0 ? (
          <p className="text-sm text-muted">{t('noLessons')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-cloud">
            {scheduled.slice(0, 5).map((l) => (
              <li key={l.id} className="flex items-center gap-3.5 py-2.5 first:pt-0 last:pb-0">
                <DateChip iso={l.startsAt} locale={locale} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy">{l.className}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <HowItWorks title={t('howTitle')} steps={[t('how1'), t('how2'), t('how3'), t('how4')]} />
    </>
  );
}
