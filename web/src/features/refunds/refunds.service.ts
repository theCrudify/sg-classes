import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type Refund = components['schemas']['Refund'];

export class RefundService {
  constructor(private readonly api: ApiClient) {}

  adminList(query: QueryOf<'/admin/refunds'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/refunds', { params: { query } }));
  }
  studentList() {
    return ApiClient.unwrap(this.api.http.GET('/student/refunds', { params: { query: { limit: 50 } } }));
  }
  create(enrollmentId: string, minutes: number, reason: string, asCredit: boolean) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/enrollments/{id}/refunds', {
        params: { path: { id: enrollmentId } },
        body: { minutes, reason, asCredit },
      }),
    );
  }
  adjust(enrollmentId: string, minutes: number, reason: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/enrollments/{id}/adjustments', {
        params: { path: { id: enrollmentId } },
        body: { minutes, reason },
      }),
    );
  }
  markPaid(id: string, reference: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/refunds/{id}/mark-paid', { params: { path: { id } }, body: { reference } }),
    );
  }
}

export const refundService = async () => new RefundService(await getApi());
