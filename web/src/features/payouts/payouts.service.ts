import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type Payout = components['schemas']['Payout'];

export class PayoutService {
  constructor(private readonly api: ApiClient) {}

  adminList(month?: string) {
    return ApiClient.unwrap(this.api.http.GET('/admin/payouts', { params: { query: { month } } }));
  }
  tutorList() {
    return ApiClient.unwrap(this.api.http.GET('/tutor/payouts'));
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
