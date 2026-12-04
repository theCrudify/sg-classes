import { getTranslations } from 'next-intl/server';
import { Money } from '@/components/ui/Money';
import { formatRupiah } from '@/lib/format/money';

/** Approved tutor pay, with lessons taught but not yet approved noted underneath. */
export async function TutorPay({
  approved,
  awaiting,
  align = 'end',
}: {
  approved: number;
  awaiting: number;
  align?: 'start' | 'end';
}) {
  const t = await getTranslations('admin.dashboard');
  return (
    <span className={`inline-flex flex-col ${align === 'end' ? 'items-end' : 'items-start gap-0.5'}`}>
      <Money amount={approved} />
      {awaiting > 0 && (
        <span className="text-[11px] font-normal tracking-normal whitespace-nowrap text-muted">
          {t('awaiting', { amount: formatRupiah(awaiting) })}
        </span>
      )}
    </span>
  );
}
