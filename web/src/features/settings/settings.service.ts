import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type Setting = components['schemas']['Setting'];

export class SettingsService {
  constructor(private readonly api: ApiClient) {}

  list(query: QueryOf<'/admin/settings'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/settings', { params: { query } }));
  }
  async int(key: string): Promise<number> {
    // shortcut: reads up to 100 settings (19 today); add GET /admin/settings/{key} if that ever grows past 100.
    const { items } = await this.list({ limit: 100 });
    return Number(items.find((s) => s.key === key)?.value ?? 0);
  }
  update(key: string, value: number | string | boolean) {
    return ApiClient.unwrap(this.api.http.PATCH('/admin/settings', { body: { key, value } }));
  }
}

export const settingsService = async () => new SettingsService(await getApi());
