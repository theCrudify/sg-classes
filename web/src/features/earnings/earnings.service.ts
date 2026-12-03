import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type EarningsStatement = components['schemas']['EarningsStatement'];

export class EarningsService {
  constructor(private readonly api: ApiClient) {}

  statement(month?: string) {
    return ApiClient.unwrap(this.api.http.GET('/tutor/earnings', { params: { query: { month } } }));
  }
  byTutor(month?: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/reports/tutor-earnings', { params: { query: { month } } }),
    );
  }
}

export const earningsService = async () => new EarningsService(await getApi());
