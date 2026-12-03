import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader, Stat } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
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
        filters={
          <nav className="flex items-center gap-3 text-sm">
            <Link href={`?month=${shiftMonth(month, -1)}`} className="underline">
              ←
            </Link>
            <span className="font-medium">{formatMonth(month, locale)}</span>
            <Link href={`?month=${shiftMonth(month, 1)}`} className="underline">
              →
            </Link>
          </nav>
        }
      />
      <div className="mb-6 max-w-xs">
        <Stat label={t('total')} value={<Money amount={r.total} />} />
      </div>
      {r.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <Table caption={t('title')}>
          <thead>
            <tr>
              <Th>{t('tutor')}</Th>
              <Th numeric>{t('lessons')}</Th>
              <Th numeric>{t('minutes')}</Th>
              <Th numeric>{t('amount')}</Th>
            </tr>
          </thead>
          <tbody>
            {r.items.map((i) => (
              <Tr key={i.tutorId}>
                <Td>{i.tutorName}</Td>
                <Td numeric>{i.lessons}</Td>
                <Td numeric>{i.minutes}</Td>
                <Td numeric>
                  <Money amount={i.amount} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
