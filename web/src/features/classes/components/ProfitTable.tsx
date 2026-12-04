'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/components/ui/cn';
import { formatRupiah } from '@/lib/format/money';

/**
 * The class's economics in plain numbers: for each possible number of students, what one
 * package brings in, what the tutor is paid for teaching it (once, however many attend), and
 * what is left. The brief's margin, shown before anyone enrolls.
 */
export function ProfitTable({
  capacity,
  packageHours,
  studentRate,
  tutorRate,
  enrolled,
}: {
  capacity: number;
  packageHours: number;
  studentRate: number;
  tutorRate: number;
  enrolled?: number;
}) {
  const t = useTranslations('admin.profit');
  const tutorPay = packageHours * tutorRate;
  const rows = Array.from({ length: Math.max(0, Math.min(capacity, 30)) }, (_, i) => {
    const students = i + 1;
    const paid = students * packageHours * studentRate;
    return { students, paid, profit: paid - tutorPay };
  });
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-relaxed text-muted">
        {t('explain', {
          studentRate: formatRupiah(studentRate),
          tutorRate: formatRupiah(tutorRate),
          hours: packageHours,
        })}
      </p>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-cloud">
        <table className="w-full text-sm">
          <caption className="sr-only">{t('title', { hours: packageHours })}</caption>
          <thead className="bg-canvas text-left text-[11px] font-semibold tracking-wider text-navy/70 uppercase">
            <tr>
              <th scope="col" className="px-4 py-2.5">
                {t('students')}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                {t('paid')}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                {t('tutorPay')}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                {t('profit')}
              </th>
              <th scope="col" className="px-4 py-2.5">
                <span className="sr-only">{t('result')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.students}
                className={cn('border-t border-cloud/70', r.students === enrolled && 'bg-gold-soft/60')}
              >
                <td className="px-4 py-2.5 font-medium">
                  {t('studentsCount', { count: r.students })}
                  {r.students === enrolled && <span className="ml-2 text-xs text-muted">{t('now')}</span>}
                </td>
                <td className="num px-4 py-2.5 text-right">{formatRupiah(r.paid)}</td>
                <td className="num px-4 py-2.5 text-right text-muted">{formatRupiah(tutorPay)}</td>
                <td
                  className={cn(
                    'num px-4 py-2.5 text-right font-semibold',
                    r.profit < 0 && 'text-danger-strong',
                  )}
                >
                  {formatRupiah(r.profit)}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={r.profit > 0 ? 'success' : r.profit === 0 ? 'neutral' : 'danger'}>
                    {r.profit > 0 ? t('gain') : r.profit === 0 ? t('even') : t('loss')}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
