import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type StudentInvoice = components['schemas']['StudentInvoice'];
export type AdminInvoice = components['schemas']['AdminInvoice'];
export type InvoiceStatus = AdminInvoice['status'];
export type PaymentMethod = components['schemas']['MarkPaidBody']['method'];

export class InvoiceService {
  constructor(private readonly api: ApiClient) {}

  studentList(cursor?: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/student/invoices', { params: { query: { limit: 50, cursor } } }),
    );
  }
  async credit(): Promise<number> {
    return (await ApiClient.unwrap(this.api.http.GET('/student/credit'))).balance;
  }
  claim(id: string, reference: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/student/invoices/{id}/claim', { params: { path: { id } }, body: { reference } }),
    );
  }
  adminList(filter: { status?: InvoiceStatus; claimed?: 'true' | 'false'; cursor?: string }) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/invoices', { params: { query: { limit: 50, ...filter } } }),
    );
  }
  markPaid(id: string, method: PaymentMethod, reference: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/invoices/{id}/mark-paid', {
        params: { path: { id } },
        body: { method, reference },
      }),
    );
  }
  revert(id: string, reason: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/invoices/{id}/revert-payment', {
        params: { path: { id } },
        body: { reason },
      }),
    );
  }
  void(id: string, reason: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/invoices/{id}/void', { params: { path: { id } }, body: { reason } }),
    );
  }
}

export const invoiceService = async () => new InvoiceService(await getApi());
