// WIB and Rupiah for message payloads (the web formats its own; channels get ready text).
const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function rp(amount: number | bigint): string {
  return rupiah.format(Number(amount)).replace(/\s/g, '');
}

export function wib(at: Date): string {
  return `${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }).format(at)} WIB`;
}
