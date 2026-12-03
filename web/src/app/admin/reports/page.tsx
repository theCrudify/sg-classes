import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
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
        <DataTable
          caption={t('perClass')}
          columns={[
            { label: t('class') },
            { label: t('revenue'), numeric: true },
            { label: t('tutorCost'), numeric: true },
            { label: t('margin'), numeric: true },
            { label: t('overhead'), numeric: true },
            { label: t('afterOverhead'), numeric: true },
          ]}
          rows={profit.items.map((c) => ({
            id: c.classId,
            values: [c.className, c.revenue, c.tutorCost, c.margin, c.overhead, c.marginAfterOverhead],
            cells: [
              c.className,
              <Money key="r" amount={c.revenue} />,
              <Money key="t" amount={c.tutorCost} />,
              <Money key="m" amount={c.margin} />,
              <Money key="o" amount={c.overhead} />,
              <span
                key="a"
                className={c.marginAfterOverhead < 0 ? 'text-danger-strong font-semibold' : 'font-semibold'}
              >
                <Money amount={c.marginAfterOverhead} />
              </span>,
            ],
          }))}
        />
        <p className="mt-3 text-xs text-muted">{t('help')}</p>
      </Card>
    </>
  );
}
