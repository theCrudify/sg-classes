import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type EarningsStatement = components['schemas']['EarningsStatement'];

export class EarningsService {
  constructor(private readonly api: ApiClient) {}

  statement(month?: string) {
    return ApiClient.unwrap(this.api.http.GET('/tutor/earnings', { params: { query: { month } } }));
  }
  lines(query: QueryOf<'/tutor/earnings/lines'>) {
    return ApiClient.unwrap(this.api.http.GET('/tutor/earnings/lines', { params: { query } }));
  }
  byTutor(query: QueryOf<'/admin/reports/tutor-earnings'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/reports/tutor-earnings', { params: { query } }));
  }
}

export const earningsService = async () => new EarningsService(await getApi());
