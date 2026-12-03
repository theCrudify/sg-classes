import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { PageHeader } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { studentService } from '@/features/students/students.service';
import { ApiError } from '@/lib/api/ApiClient';
import { formatHours } from '@/lib/format/money';
import { getFeatures } from '@/features/meta/meta.service';
import { RefundButton } from './RefundButton';
import { AdjustButton } from './AdjustButton';

export default async function AdminStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('admin.students');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const s = await (await studentService()).get(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const features = await getFeatures();
  return (
    <>
      <PageHeader title={s.fullName} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {s.enrollments.map((e) => (
          <Card key={e.enrollmentId} className="flex flex-col gap-2">
            <p className="font-medium">{e.className}</p>
            <StatusBadge group="enrollment_statuses" code={e.status} />
            <p className="num text-2xl font-semibold">
              {tc('hours', { hours: formatHours(e.balanceMinutes, locale) })}
            </p>
            <AdjustButton enrollmentId={e.enrollmentId} className={e.className} />
            {features.refunds && e.balanceMinutes > 0 && (
              <RefundButton
                enrollmentId={e.enrollmentId}
                className={e.className}
                hoursLeft={e.balanceMinutes / 60}
              />
            )}
          </Card>
        ))}
      </div>
      <h2 className="mb-3 text-base font-semibold">{t('ledger')}</h2>
      <Table caption={t('ledger')}>
        <thead>
          <tr>
            <Th>{t('when')}</Th>
            <Th>{t('class')}</Th>
            <Th>{t('what')}</Th>
            <Th numeric>{t('change')}</Th>
          </tr>
        </thead>
        <tbody>
          {s.ledger.map((e) => (
            <Tr key={e.id}>
              <Td>
                <DateTimeWIB iso={e.lessonStartsAt ?? e.createdAt} />
              </Td>
              <Td>{e.className}</Td>
              <Td>
                <StatusBadge group="ledger_kinds" code={e.kind} />{' '}
                <span className="text-muted">{e.invoiceNumber ?? e.note ?? ''}</span>
              </Td>
              <Td numeric>
                {e.deltaMinutes > 0 ? '+' : '−'}
                {tc('hours', { hours: formatHours(Math.abs(e.deltaMinutes), locale) })}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
