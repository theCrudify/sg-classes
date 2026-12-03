import { formatRupiah } from '@/lib/format/money';

/** Amounts always use Money: id-ID Rupiah, tabular, never wrapped (C6). */
export function Money({ amount, className }: { amount: number; className?: string }) {
  return <span className={`num ${className ?? ''}`}>{formatRupiah(amount)}</span>;
}
