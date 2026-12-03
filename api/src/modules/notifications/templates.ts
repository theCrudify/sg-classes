import { LOCALE, type Locale, type NotificationKind } from '../../core/codes.generated.js';

type Payload = Record<string, string | number>;
type Template = { subject: string; text: string };

// Email and WhatsApp text in the recipient's language; payloads are already formatted
// (Rupiah, WIB) and follow the A6 matrix, so templates only place values.
const TEMPLATES: Record<Locale, Record<NotificationKind, Template>> = {
  en: {
    invoice_issued: {
      subject: 'Invoice {number}',
      text: 'Your invoice for {className} is {amount}, due {dueAt}.',
    },
    invoice_due: {
      subject: 'Invoice {number} is due soon',
      text: 'Please pay {amount} for {className} by {dueAt}.',
    },
    low_balance: {
      subject: 'Hours running low',
      text: '{className}: {hours} hours left. Your top-up invoice is ready.',
    },
    hours_exhausted: {
      subject: 'Out of hours',
      text: '{className}: you are out of hours. Pay the top-up to keep your seat.',
    },
    lesson_tomorrow: { subject: 'Lesson soon', text: '{className}: {when}.' },
    lesson_changed: { subject: 'Lesson changed', text: '{className}: {change} — {when}.' },
    logbook_approved: {
      subject: 'Logbook ready',
      text: 'The {month} logbook for {className} is ready to read.',
    },
    changes_requested: { subject: 'Logbook needs changes', text: '{className}, {month}: {note}' },
    refund_issued: {
      subject: 'Credit note {number}',
      text: 'A credit note of {amount} for {className} was issued.',
    },
    payout_paid: { subject: 'Payout paid', text: 'Your {month} payout of {amount} was paid.' },
  },
  id: {
    invoice_issued: {
      subject: 'Tagihan {number}',
      text: 'Tagihan {className} sebesar {amount}, jatuh tempo {dueAt}.',
    },
    invoice_due: {
      subject: 'Tagihan {number} segera jatuh tempo',
      text: 'Mohon bayar {amount} untuk {className} paling lambat {dueAt}.',
    },
    low_balance: {
      subject: 'Jam hampir habis',
      text: '{className}: sisa {hours} jam. Tagihan isi ulang sudah tersedia.',
    },
    hours_exhausted: {
      subject: 'Jam habis',
      text: '{className}: jam Anda habis. Bayar isi ulang agar kursi tetap aman.',
    },
    lesson_tomorrow: { subject: 'Pertemuan segera', text: '{className}: {when}.' },
    lesson_changed: { subject: 'Jadwal berubah', text: '{className}: {change} — {when}.' },
    logbook_approved: {
      subject: 'Logbook tersedia',
      text: 'Logbook {className} bulan {month} sudah bisa dibaca.',
    },
    changes_requested: { subject: 'Logbook perlu revisi', text: '{className}, {month}: {note}' },
    refund_issued: {
      subject: 'Nota kredit {number}',
      text: 'Nota kredit {amount} untuk {className} telah terbit.',
    },
    payout_paid: { subject: 'Honor dibayarkan', text: 'Honor {month} sebesar {amount} sudah dibayarkan.' },
  },
};

export function render(kind: NotificationKind, payload: Payload, locale: string | null): Template {
  const t = TEMPLATES[locale === LOCALE.id ? LOCALE.id : LOCALE.en][kind];
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(payload[k] ?? ''));
  return { subject: fill(t.subject), text: fill(t.text) };
}
