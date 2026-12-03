import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type ClassProfit = components['schemas']['ClassProfit'];

export class ReportService {
  constructor(private readonly api: ApiClient) {}

  dashboard() {
    return ApiClient.unwrap(this.api.http.GET('/admin/dashboard'));
  }
  profitability() {
    return ApiClient.unwrap(this.api.http.GET('/admin/reports/profitability'));
  }
}

export const reportService = async () => new ReportService(await getApi());
