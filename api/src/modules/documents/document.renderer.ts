import { INVOICE_KIND, REFUND_STATUS } from '../../core/codes.generated.js';
import { BrandedPdf } from '../../lib/pdf/BrandedPdf.js';
import { rp, wib } from '../notifications/format.js';
import type { CreditNoteRow, InvoiceDocRow } from './document.repository.js';

export function renderInvoice(i: InvoiceDocRow): Promise<Buffer> {
  const pdf = new BrandedPdf(`Invoice ${i.number}`);
  pdf
    .line(i.student_name)
    .line(i.student_email, { muted: true })
    .line(`Issued ${wib(i.issued_at)} · due ${wib(i.due_at)}`, { muted: true });
  pdf.table(
    ['Item', 'Hours', 'Rate / h', 'Amount'],
    [
      [
        `${i.class_name} (${i.kind === INVOICE_KIND.top_up ? 'top-up' : 'package'})`,
        String(i.hours),
        rp(i.rate_snapshot),
        rp(i.amount),
      ],
    ],
    [245, 60, 90, 100],
  );
  pdf.rows([
    { label: 'Amount', value: rp(i.amount) },
    ...(i.credit_applied > 0n
      ? [{ label: 'Account credit applied', value: `− ${rp(i.credit_applied)}` }]
      : []),
    { label: i.is_paid ? 'Paid' : 'Amount due', value: rp(i.amount - i.credit_applied), bold: true },
  ]);
  pdf.note(
    'Payment is simulated: transfer the amount due with the invoice number in the note; an admin confirms it. BCA 0000 1111 22 · PT. Generasi Bintang Cemerlang.',
  );
  return pdf.toBuffer();
}

export function renderReceipt(i: InvoiceDocRow): Promise<Buffer> {
  const pdf = new BrandedPdf(`Receipt ${i.number}`);
  pdf
    .line(i.student_name)
    .line(`Paid ${i.paid_at ? wib(i.paid_at) : ''} · ${i.payment_method ?? ''} ${i.payment_ref ?? ''}`, {
      muted: true,
    });
  pdf.rows([
    { label: `${i.class_name}: ${i.hours} hours at ${rp(i.rate_snapshot)} / h`, value: rp(i.amount) },
    ...(i.credit_applied > 0n
      ? [{ label: 'Account credit applied', value: `− ${rp(i.credit_applied)}` }]
      : []),
    { label: 'Received', value: rp(i.amount - i.credit_applied), bold: true },
  ]);
  pdf.note(`${i.hours} hours were added to the student's balance on payment.`);
  return pdf.toBuffer();
}

export function renderCreditNote(c: CreditNoteRow): Promise<Buffer> {
  const pdf = new BrandedPdf(`Credit note ${c.number}`);
  pdf.line(c.student_name).line(`Issued ${wib(c.created_at)} · against ${c.invoice_number}`, { muted: true });
  pdf.rows([
    {
      label: `${c.class_name}: ${c.minutes / 60} unused hours at ${rp(c.rate_snapshot)} / h`,
      value: rp(c.amount),
    },
    {
      label:
        c.payment_ref === 'ACCOUNT_CREDIT'
          ? 'Kept as account credit'
          : c.status === REFUND_STATUS.paid
            ? `Paid out · ${c.payment_ref ?? ''}`
            : 'To pay out',
      value: rp(c.amount),
      bold: true,
    },
  ]);
  pdf.note(`Reason: ${c.reason}`);
  return pdf.toBuffer();
}
