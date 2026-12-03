import { getLocale } from 'next-intl/server';
import { getCodes, type CodeGroup } from '@/features/meta/meta.service';
import { Badge, type Tone } from './Badge';

/** Label and tone come from GET /meta/codes, so no status is hardcoded in the web app (C4, C8). */
export async function StatusBadge({ group, code }: { group: CodeGroup; code: string }) {
  const [codes, locale] = await Promise.all([getCodes(), getLocale()]);
  const item = codes[group]?.find((c) => c.code === code);
  const label = item ? (locale === 'id' ? item.labelId : item.labelEn) : code;
  return <Badge tone={(item?.tone ?? 'neutral') as Tone}>{label}</Badge>;
}
