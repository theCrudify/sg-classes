import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat, StatStrip } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { costService } from '@/features/costs/costs.service';
import { getFeatures } from '@/features/meta/meta.service';
import { reportService } from '@/features/reports/reports.service';
import { formatMonth } from '@/lib/format/time';
import { TrendChart } from './TrendChart';
import { TutorPay } from '@/features/reports/components/TutorPay';
import { listParams, serverList, type SearchParams, type SortOf } from '@/lib/api/list';

/** I3: margin before and after overhead, next month's forecast and the trend. */
export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = listParams<SortOf<'/admin/reports/profitability'>>(await searchParams);
  if (!(await getFeatures()).costsForecast) notFound();
  const t = await getTranslations('admin.reports');
  const locale = await getLocale();
  const costs = await costService();
  const [forecast, trends, profit] = await Promise.all([
    costs.forecast(),
    costs.trends(),
    (await reportService()).profitability(params),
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
        <CardTitle description={t('trendHelp')}>{t('trend', { months: trends.months.length })}</CardTitle>
        <TrendChart
          data={trends.months.map((m) => ({ ...m, month: formatMonth(m.month, locale) }))}
          labels={labels}
        />
      </Card>
      <section className="mb-6">
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-navy">
          {t('forecast', { month: formatMonth(forecast.month, locale) })}
        </h2>
        <StatStrip>
          <Stat label={t('revenue')} value={<Money amount={forecast.revenue} />} />
          <Stat label={t('tutorCost')} value={<Money amount={forecast.tutorCost} />} />
          <Stat emphasis label={t('margin')} value={<Money amount={forecast.margin} />} />
          <Stat label={t('cashExpected')} value={<Money amount={forecast.cashExpected} />} />
        </StatStrip>
      </section>
      <section>
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-navy">{t('perClass')}</h2>
        <DataTable
          caption={t('perClass')}
          server={serverList(profit, params)}
          columns={[
            { label: t('class'), sortKey: 'className' },
            { label: t('revenue'), numeric: true, sortKey: 'revenue' },
            { label: t('tutorCost'), numeric: true, sortKey: 'tutorCost' },
            { label: t('margin'), numeric: true, sortKey: 'margin' },
            { label: t('earnedMargin'), numeric: true, sortKey: 'earnedMargin' },
            { label: t('overhead'), numeric: true, sortKey: 'overhead' },
            { label: t('afterOverhead'), numeric: true, sortKey: 'marginAfterOverhead' },
          ]}
          rows={profit.items.map((c) => ({
            id: c.classId,
            cells: [
              <span key="n" className="font-medium">
                {c.className}
              </span>,
              <Money key="r" amount={c.revenue} />,
              <TutorPay key="t" approved={c.tutorCost} awaiting={c.tutorCostAccrued} />,
              <Money key="m" amount={c.margin} />,
              <Money key="e" amount={c.earnedMargin} />,
              <Money key="o" amount={c.overhead} />,
              <span
                key="a"
                className={c.marginAfterOverhead < 0 ? 'font-semibold text-danger-strong' : 'font-semibold'}
              >
                <Money amount={c.marginAfterOverhead} />
              </span>,
            ],
          }))}
        />
        <p className="mt-2.5 text-xs leading-relaxed text-muted">{t('help')}</p>
      </section>
    </>
  );
}
