import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/DataTable';
import { studentService } from '@/features/students/students.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatHours } from '@/lib/format/money';
import { codeLabeler, getFeatures } from '@/features/meta/meta.service';
import { RefundButton } from './RefundButton';
import { AdjustButton } from './AdjustButton';
import { settingsService } from '@/features/settings/settings.service';

export default async function AdminStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('admin.students');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const s = await (await studentService()).get(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const [features, label, maxAdjustMinutes] = await Promise.all([
    getFeatures(),
    codeLabeler(locale),
    settingsService().then((x) => x.int('lesson_max_minutes')),
  ]);
  return (
    <>
      <PageHeader eyebrow={s.email} title={s.fullName} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {s.enrollments.map((e) => (
          <Card key={e.enrollmentId} className="flex flex-col overflow-hidden p-0">
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
              <p className="font-semibold text-navy">{e.className}</p>
              <StatusBadge group="enrollment_statuses" code={e.status} />
            </div>
            <div className="px-5 pb-4">
              <p className="num text-2xl font-semibold tracking-tight text-navy">
                {tc('hours', { hours: formatHours(e.balanceMinutes, locale) })}
              </p>
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-cloud bg-canvas/45 px-5 py-2.5">
              <AdjustButton
                enrollmentId={e.enrollmentId}
                className={e.className}
                maxHours={maxAdjustMinutes / 60}
                hoursLeft={e.balanceMinutes / 60}
              />
              {features.refunds && e.balanceMinutes > 0 && (
                <RefundButton
                  enrollmentId={e.enrollmentId}
                  className={e.className}
                  hoursLeft={e.balanceMinutes / 60}
                />
              )}
            </div>
          </Card>
        ))}
      </div>
      <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-navy">{t('ledger')}</h2>
      <DataTable
        caption={t('ledger')}
        columns={[
          { label: t('when') },
          { label: t('class') },
          { label: t('what') },
          { label: t('change'), numeric: true },
        ]}
        rows={s.ledger.map((e) => ({
          id: e.id,
          values: [
            e.lessonStartsAt ?? e.createdAt,
            e.className,
            `${label('ledger_kinds', e.kind)} ${e.invoiceNumber ?? e.note ?? ''}`,
            e.deltaMinutes,
          ],
          cells: [
            <DateTimeWIB key="w" iso={e.lessonStartsAt ?? e.createdAt} />,
            e.className,
            <span key="k">
              <StatusBadge group="ledger_kinds" code={e.kind} />{' '}
              <span className="text-muted">{e.invoiceNumber ?? e.note ?? ''}</span>
            </span>,
            `${e.deltaMinutes > 0 ? '+' : '−'}${tc('hours', { hours: formatHours(Math.abs(e.deltaMinutes), locale) })}`,
          ],
        }))}
      />
    </>
  );
}
