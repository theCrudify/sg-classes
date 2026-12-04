import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Callout, Card, CardTitle } from '@/components/ui/Card';
import { TutorPay } from '@/features/reports/components/TutorPay';
import { formatRupiah } from '@/lib/format/money';
import { ProfitTable } from '@/features/classes/components/ProfitTable';
import { profitableFrom } from '@/features/classes/economics';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { archiveClassAction } from '@/features/classes/classes.actions';
import { ClassForm } from '@/features/classes/components/ClassForm';
import { classService } from '@/features/classes/classes.service';
import { ApiError } from '@/lib/api/ApiClient';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { DataTable } from '@/components/ui/DataTable';
import { lessonService } from '@/features/lessons/lessons.service';
import { reportService } from '@/features/reports/reports.service';
import { formatRange, isFuture, isoToWibLocal, monthStartIso } from '@/lib/format/time';
import { getLocale } from 'next-intl/server';
import { LessonActions } from './LessonActions';
import { RescheduleLesson } from '@/app/tutor/schedule/RescheduleLesson';
import { adminChangeLessonAction } from '@/features/lessons/lessons.actions';
import { PackageForm } from './PackageForm';
import { codeLabeler, getFeatures } from '@/features/meta/meta.service';
import { upsertPackageAction } from '@/features/classes/classes.actions';
import { Badge } from '@/components/ui/Badge';

export default async function AdminClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('admin.classes');
  const classes = await classService();
  const locale = await getLocale();
  const tl = await getTranslations('admin.lessons');
  const label = await codeLabeler(locale);
  const [lessons, report] = await Promise.all([
    (await lessonService()).adminLessons({ classId: id, from: monthStartIso(-2) }),
    (await reportService()).profitability(),
  ]);
  const pnl = report.items.find((r) => r.classId === id);
  const features = await getFeatures();
  const [packages, attendance] = features.packages
    ? await Promise.all([classes.packages(id), classes.attendance(id)])
    : [{ items: [] }, { items: [] }];
  const tp = await getTranslations('admin.packages');
  const [cls, tutors] = await Promise.all([
    classes.get(id).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    classes.tutors(),
  ]);
  const archived = cls.status === 'archived';
  return (
    <>
      <PageHeader
        eyebrow={cls.tutorName}
        title={cls.name}
        action={
          <div className="flex items-center gap-2.5">
            <StatusBadge group="class_statuses" code={cls.status} />
            <ConfirmDialog
              trigger={archived ? t('reopen') : t('archive')}
              title={archived ? t('reopenTitle') : t('archiveTitle')}
              message={archived ? t('reopenMessage') : t('archiveMessage')}
              confirmLabel={archived ? t('reopen') : t('archive')}
              done={t('statusChanged')}
              action={archiveClassAction.bind(null, id)}
              hidden={{ status: archived ? 'active' : 'archived' }}
              variant={archived ? 'primary' : 'destructive'}
              triggerVariant="ghost"
            />
          </div>
        }
      />
      <StatStrip className="mb-4">
        <Stat label={t('seats')} value={`${cls.seatsTaken} / ${cls.capacity}`} />
        <Stat label={t('packagePrice')} value={<Money amount={cls.packagePrice} />} />
        <Stat
          label={t('profitableFrom')}
          value={
            profitableFrom(cls.studentRate, cls.tutorRate) <= cls.capacity
              ? t('studentsCount', { count: profitableFrom(cls.studentRate, cls.tutorRate) })
              : t('neverProfitable')
          }
        />
        <Stat label={t('tutor')} value={<span className="text-base font-medium">{cls.tutorName}</span>} />
      </StatStrip>
      {pnl && (pnl.revenue !== 0 || pnl.tutorCost + pnl.tutorCostAccrued !== 0) ? (
        <StatStrip className="mb-6">
          <Stat
            label={t('revenue')}
            value={<Money amount={pnl.revenue} />}
            hint={t('revenueHint', { prepaid: formatRupiah(Math.max(0, pnl.revenue - pnl.consumedValue)) })}
          />
          <Stat
            label={t('tutorCost')}
            value={<TutorPay align="start" approved={pnl.tutorCost} awaiting={pnl.tutorCostAccrued} />}
            hint={t('tutorCostHint')}
          />
          <Stat label={t('margin')} value={<Money amount={pnl.margin} />} hint={t('marginHint')} />
          <Stat
            emphasis
            label={t('earnedMargin')}
            value={<Money amount={pnl.earnedMargin} />}
            hint={t('earnedHint')}
          />
        </StatStrip>
      ) : (
        <div className="mb-6">
          <Callout>{t('noMoneyYet')}</Callout>
        </div>
      )}
      <Card className="mb-6">
        <CardTitle>{t('simulation')}</CardTitle>
        <ProfitTable
          capacity={cls.capacity}
          packageHours={cls.packageHours}
          studentRate={cls.studentRate}
          tutorRate={cls.tutorRate}
          enrolled={cls.seatsTaken}
        />
      </Card>
      <section className="mb-6">
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-navy">{tl('title')}</h2>
        {lessons.items.length === 0 ? (
          <EmptyState title={tl('empty')} />
        ) : (
          <DataTable
            caption={tl('title')}
            columns={[
              { label: tl('when') },
              { label: tl('tutor') },
              { label: tl('status') },
              { label: tl('actions'), sortable: false },
            ]}
            rows={lessons.items.map((l) => ({
              id: l.id,
              values: [l.startsAt, l.tutorName, label('lesson_statuses', l.status), null],
              cells: [
                <DateTimeWIB key="w" iso={l.startsAt} endIso={l.endsAt} />,
                l.tutorName,
                <span key="s">
                  <StatusBadge group="lesson_statuses" code={l.status} />
                  {l.statusReason && <span className="mt-1 block text-xs text-muted">{l.statusReason}</span>}
                </span>,
                <span key="a" className="flex flex-wrap gap-1.5">
                  {l.status === 'scheduled' && isFuture(l.startsAt) && (
                    <RescheduleLesson
                      id={l.id}
                      when={formatRange(l.startsAt, l.endsAt, locale)}
                      startsAt={isoToWibLocal(l.startsAt)}
                      endsAt={isoToWibLocal(l.endsAt)}
                      action={adminChangeLessonAction}
                      tutors={tutors}
                      tutorId={l.tutorId}
                    />
                  )}
                  {l.status === 'scheduled' && (isFuture(l.startsAt) || !isFuture(l.endsAt)) && (
                    <LessonActions
                      id={l.id}
                      when={formatRange(l.startsAt, l.endsAt, locale)}
                      ended={!isFuture(l.endsAt)}
                      students={cls.seatsTaken}
                    />
                  )}
                </span>,
              ],
            }))}
          />
        )}
      </section>
      {features.packages && (
        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardTitle>{tp('title')}</CardTitle>
            <ul className="mb-4 flex flex-wrap gap-2">
              {packages.items.map((p) => (
                <li key={p.id}>
                  <Badge tone={p.isActive ? 'success' : 'muted'}>
                    {tp('option', { hours: p.hours })} · <Money amount={p.price} />
                  </Badge>
                </li>
              ))}
            </ul>
            {!archived && <PackageForm action={upsertPackageAction.bind(null, id)} />}
          </Card>
          <Card>
            <CardTitle>{tp('attendance')}</CardTitle>
            {attendance.items.length === 0 ? (
              <p className="text-sm text-muted">{tp('noAttendance')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-cloud text-sm">
                {attendance.items.map((l) => (
                  <li key={l.lessonId} className="py-2.5 first:pt-0 last:pb-0">
                    <DateTimeWIB iso={l.startsAt} endIso={l.endsAt} />
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {l.marks.map((m) => (
                        <Badge
                          key={m.enrollmentId}
                          tone={m.present === false ? 'danger' : m.present ? 'success' : 'muted'}
                        >
                          {m.studentName}
                        </Badge>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      {!archived && (
        <Card>
          <CardTitle>{t('edit')}</CardTitle>
          <ClassForm tutors={tutors} initial={cls} defaultPackageHours={cls.packageHours} />
        </Card>
      )}
    </>
  );
}
