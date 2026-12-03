import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { costService } from '@/features/costs/costs.service';
import { getFeatures } from '@/features/meta/meta.service';
import { reportService } from '@/features/reports/reports.service';
import { formatMonth } from '@/lib/format/time';
import { TrendChart } from './TrendChart';

/** I3: margin before and after overhead, next month's forecast and the trend. */
export default async function AdminReportsPage() {
  if (!(await getFeatures()).costsForecast) notFound();
  const t = await getTranslations('admin.reports');
  const locale = await getLocale();
  const costs = await costService();
  const [forecast, trends, profit] = await Promise.all([
    costs.forecast(),
    costs.trends(),
    (await reportService()).profitability(),
  ]);
  const labels = {
    revenue: t('revenue'),
    tutorCost: t('tutorCost'),
    overhead: t('overhead'),
    margin: t('margin'),
  };
  return (
    <>
      <PageHeader title={t('title')} />
      <Card className="mb-6">
        <CardTitle>{t('trend', { months: trends.months.length })}</CardTitle>
        <TrendChart
          data={trends.months.map((m) => ({ ...m, month: formatMonth(m.month, locale) }))}
          labels={labels}
        />
      </Card>
      <h2 className="mb-3 text-base font-semibold">
        {t('forecast', { month: formatMonth(forecast.month, locale) })}
      </h2>
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label={t('revenue')} value={<Money amount={forecast.revenue} />} />
        <Stat label={t('tutorCost')} value={<Money amount={forecast.tutorCost} />} />
        <Stat label={t('margin')} value={<Money amount={forecast.margin} />} />
        <Stat label={t('cashExpected')} value={<Money amount={forecast.cashExpected} />} />
      </div>
      <Card>
        <CardTitle>{t('perClass')}</CardTitle>
        <Table caption={t('perClass')}>
          <thead>
            <tr>
              <Th>{t('class')}</Th>
              <Th numeric>{t('revenue')}</Th>
              <Th numeric>{t('tutorCost')}</Th>
              <Th numeric>{t('margin')}</Th>
              <Th numeric>{t('overhead')}</Th>
              <Th numeric>{t('afterOverhead')}</Th>
            </tr>
          </thead>
          <tbody>
            {profit.items.map((c) => (
              <Tr key={c.classId}>
                <Td>{c.className}</Td>
                <Td numeric>
                  <Money amount={c.revenue} />
                </Td>
                <Td numeric>
                  <Money amount={c.tutorCost} />
                </Td>
                <Td numeric>
                  <Money amount={c.margin} />
                </Td>
                <Td numeric>
                  <Money amount={c.overhead} />
                </Td>
                <Td
                  numeric
                  className={c.marginAfterOverhead < 0 ? 'text-danger-strong font-semibold' : 'font-semibold'}
                >
                  <Money amount={c.marginAfterOverhead} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
        <p className="mt-3 text-xs text-muted">{t('help')}</p>
      </Card>
    </>
  );
}
