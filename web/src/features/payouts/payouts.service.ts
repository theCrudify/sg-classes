import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type Payout = components['schemas']['Payout'];

export class PayoutService {
  constructor(private readonly api: ApiClient) {}

  adminList(query: QueryOf<'/admin/payouts'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/payouts', { params: { query } }));
  }
  tutorList(query: QueryOf<'/tutor/payouts'> = {}) {
    return ApiClient.unwrap(this.api.http.GET('/tutor/payouts', { params: { query } }));
  }
  generate(month: string) {
    return ApiClient.unwrap(this.api.http.POST('/admin/payouts', { body: { month } }));
  }
  markPaid(id: string, reference: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/payouts/{id}/mark-paid', { params: { path: { id } }, body: { reference } }),
    );
  }
}

export const payoutService = async () => new PayoutService(await getApi());
