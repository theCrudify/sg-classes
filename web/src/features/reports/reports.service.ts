import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type ClassProfit = components['schemas']['ClassProfit'];

export class ReportService {
  constructor(private readonly api: ApiClient) {}

  dashboard() {
    return ApiClient.unwrap(this.api.http.GET('/admin/dashboard'));
  }
  profitability(query: QueryOf<'/admin/reports/profitability'> = {}) {
    return ApiClient.unwrap(this.api.http.GET('/admin/reports/profitability', { params: { query } }));
  }
}

export const reportService = async () => new ReportService(await getApi());
