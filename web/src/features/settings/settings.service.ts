import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type Setting = components['schemas']['Setting'];

export class SettingsService {
  constructor(private readonly api: ApiClient) {}

  async list(): Promise<Setting[]> {
    return (await ApiClient.unwrap(this.api.http.GET('/admin/settings'))).items;
  }
  async int(key: string): Promise<number> {
    return Number((await this.list()).find((s) => s.key === key)?.value ?? 0);
  }
  update(key: string, value: number | string | boolean) {
    return ApiClient.unwrap(this.api.http.PATCH('/admin/settings', { body: { key, value } }));
  }
}

export const settingsService = async () => new SettingsService(await getApi());
