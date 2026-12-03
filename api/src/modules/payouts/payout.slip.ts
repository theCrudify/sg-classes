import { BrandedPdf } from '../../lib/pdf/BrandedPdf.js';
import { rp, wib } from '../notifications/format.js';
import type { PayoutRow, SlipLine } from './payout.repository.js';

/** PayoutSlipRenderer: the payslip PDF, built in memory from the payout and its lessons. */
export function renderPayslip(p: PayoutRow, lines: SlipLine[], monthKey: string): Promise<Buffer> {
  const pdf = new BrandedPdf(`Payslip · ${monthKey}`);
  pdf
    .line(p.tutor_name)
    .line(`Status: ${p.status}${p.payment_ref ? ` · ${p.payment_ref}` : ''}`, { muted: true });
  pdf.table(
    ['Lesson (WIB)', 'Class', 'Minutes', 'Rate / h', 'Amount'],
    lines.map((l) => [wib(l.starts_at), l.class_name, String(l.minutes), rp(l.rate), rp(l.amount)]),
    [140, 150, 50, 75, 80],
  );
  pdf.rows([
    { label: 'Gross', value: rp(p.gross) },
    {
      label: `Withholding (PPh 21) ${p.withholding_rate_bp === 0 ? '— not set' : `${p.withholding_rate_bp / 100}%`}`,
      value: rp(p.withholding),
    },
    { label: 'Net', value: rp(p.net), bold: true },
  ]);
  pdf.note(
    'The withholding rate is set by finance per tutor tax status; this slip records the rate used when the payout was generated.',
  );
  return pdf.toBuffer();
}
