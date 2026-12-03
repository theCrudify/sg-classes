import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader, Stat } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { earningsService } from '@/features/earnings/earnings.service';
import { currentMonthKey, formatMonth, shiftMonth } from '@/lib/format/time';

export default async function AdminTutorEarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const sp = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? '') ? sp.month! : currentMonthKey();
  const t = await getTranslations('admin.tutors');
  const locale = await getLocale();
  const r = await (await earningsService()).byTutor(month);
  return (
    <>
      <PageHeader
        title={t('title')}
        action={
          <nav className="flex items-center gap-1.5">
            <Link
              href={`?month=${shiftMonth(month, -1)}`}
              aria-label={formatMonth(shiftMonth(month, -1), locale)}
              className={buttonClass('ghost', 'sm')}
            >
              <ChevronLeft />
            </Link>
            <span className="min-w-32 text-center text-sm font-semibold text-navy">
              {formatMonth(month, locale)}
            </span>
            <Link
              href={`?month=${shiftMonth(month, 1)}`}
              aria-label={formatMonth(shiftMonth(month, 1), locale)}
              className={buttonClass('ghost', 'sm')}
            >
              <ChevronRight />
            </Link>
          </nav>
        }
      />
      <div className="mb-6 max-w-xs">
        <Stat emphasis label={t('total')} value={<Money amount={r.total} />} />
      </div>
      {r.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <DataTable
          caption={t('title')}
          columns={[
            { label: t('tutor') },
            { label: t('lessons'), numeric: true },
            { label: t('minutes'), numeric: true },
            { label: t('amount'), numeric: true },
          ]}
          rows={r.items.map((i) => ({
            id: i.tutorId,
            values: [i.tutorName, i.lessons, i.minutes, i.amount],
            cells: [i.tutorName, i.lessons, i.minutes, <Money key="a" amount={i.amount} />],
          }))}
        />
      )}
    </>
  );
}
