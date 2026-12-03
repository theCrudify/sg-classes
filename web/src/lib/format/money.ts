const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

/** Money is always Rupiah in id-ID: Rp150.000 (A3.1), whatever the UI language. */
export function formatRupiah(amount: number): string {
  return rupiah.format(amount).replace(/\s/g, '');
}

export function formatHours(minutes: number, locale: string): string {
  return new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-GB', { maximumFractionDigits: 2 }).format(
    minutes / 60,
  );
}
