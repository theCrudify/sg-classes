import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type Cost = components['schemas']['Cost'];
export type CreateCost = components['schemas']['CreateCostBody'];

export class CostService {
  constructor(private readonly api: ApiClient) {}

  list(month?: string) {
    return ApiClient.unwrap(this.api.http.GET('/admin/costs', { params: { query: { month } } }));
  }
  create(body: CreateCost) {
    return ApiClient.unwrap(this.api.http.POST('/admin/costs', { body }));
  }
  async remove(id: string) {
    const { response } = await this.api.http.DELETE('/admin/costs/{id}', { params: { path: { id } } });
    if (!response.ok) throw new Error(`delete failed: ${response.status}`);
  }
  forecast() {
    return ApiClient.unwrap(this.api.http.GET('/admin/reports/forecast'));
  }
  trends() {
    return ApiClient.unwrap(this.api.http.GET('/admin/reports/trends'));
  }
}

export const costService = async () => new CostService(await getApi());
