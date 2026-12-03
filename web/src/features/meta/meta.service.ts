import { cache } from 'react';
import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type CodeItem = components['schemas']['CodeItem'];
export type CodeGroup =
  | 'roles'
  | 'class_statuses'
  | 'enrollment_statuses'
  | 'invoice_kinds'
  | 'invoice_statuses'
  | 'ledger_kinds'
  | 'lesson_statuses'
  | 'logbook_statuses'
  | 'review_actions'
  | 'payment_methods'
  | 'refund_statuses'
  | 'payout_statuses'
  | 'cost_categories';

export class MetaService {
  constructor(private readonly api: ApiClient) {}

  features() {
    return ApiClient.unwrap(this.api.http.GET('/meta/features'));
  }

  async codes(): Promise<Record<string, CodeItem[]>> {
    return (await ApiClient.unwrap(this.api.http.GET('/meta/codes'))).groups;
  }
}

/** Reference codes once per request: labels in both languages, tones and flags (C8). */
export const getCodes = cache(async () => new MetaService(await getApi()).codes());

/** Which extensions are on (A7.1 quality gate), once per request. */
export const getFeatures = cache(async () => new MetaService(await getApi()).features());

export async function codeLabel(group: CodeGroup, code: string, locale: string): Promise<string> {
  const item = (await getCodes())[group]?.find((c) => c.code === code);
  return item ? (locale === 'id' ? item.labelId : item.labelEn) : code;
}

/** One lookup for many rows: returns a sync labeller for the current locale. */
export async function codeLabeler(locale: string): Promise<(group: CodeGroup, code: string) => string> {
  const codes = await getCodes();
  return (group, code) => {
    const item = codes[group]?.find((c) => c.code === code);
    return item ? (locale === 'id' ? item.labelId : item.labelEn) : code;
  };
}
