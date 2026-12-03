import { getLocale } from 'next-intl/server';
import { formatDate, formatDateTime, formatRange } from '@/lib/format/time';

/** Times always carry the WIB label (C6). */
export async function DateTimeWIB({
  iso,
  endIso,
  dateOnly,
}: {
  iso: string;
  endIso?: string;
  dateOnly?: boolean;
}) {
  const locale = await getLocale();
  const text = endIso
    ? formatRange(iso, endIso, locale)
    : dateOnly
      ? formatDate(iso, locale)
      : formatDateTime(iso, locale);
  return (
    <time dateTime={iso} className="num">
      {text}
    </time>
  );
}
